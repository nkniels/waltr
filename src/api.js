import { supabase } from './lib/supabase';

const SHOP_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const STORAGE_BUCKET = 'product-images';
const ACTIVE_SHOP_STORAGE_KEY = 'walter_active_shop_id';

export function generateShopCode(length = 6) {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += SHOP_CODE_CHARS[Math.floor(Math.random() * SHOP_CODE_CHARS.length)];
  }
  return code;
}

export function getWhatsAppShopLink(shopCode, fallbackPhone = '') {
  const rawNumber = import.meta.env.VITE_WA_NUMBER || fallbackPhone || '';
  const digits = rawNumber.replace(/\D/g, '');
  if (!digits || !shopCode) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(shopCode)}`;
}

async function dataUrlToBlob(dataUrl) {
  const res = await fetch(dataUrl);
  return res.blob();
}

async function uploadProductImage(shopId, imageDataUrl) {
  if (!imageDataUrl) return null;
  if (!imageDataUrl.startsWith('data:image/')) {
    return imageDataUrl;
  }

  try {
    const blob = await dataUrlToBlob(imageDataUrl);
    const fileName = `${shopId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;

    const { error: uploadError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .upload(fileName, blob, {
        contentType: 'image/jpeg',
        upsert: false,
      });

    if (uploadError) {
      // Fallback to compressed data URL if storage bucket isn't provisioned yet
      return imageDataUrl;
    }

    const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(fileName);
    return data?.publicUrl || imageDataUrl;
  } catch {
    return imageDataUrl;
  }
}

export const walterApi = {
  // ---------------- AUTH ----------------
  async getSession() {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return data.session;
  },

  onAuthStateChange(callback) {
    return supabase.auth.onAuthStateChange((_event, session) => {
      callback(session);
    });
  },

  async signIn(email, password) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanPassword = (password || '').trim();
    if (!cleanEmail || !cleanPassword) {
      throw new Error('Veuillez renseigner votre email et mot de passe.');
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: cleanPassword,
    });
    if (error) throw error;
    return data;
  },

  async signUp(email, password) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanPassword = (password || '').trim();
    if (!cleanEmail || cleanPassword.length < 6) {
      throw new Error('Email valide et mot de passe (min. 6 caractères) requis.');
    }
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password: cleanPassword,
    });
    if (error) throw error;
    return data;
  },

  async signOut() {
    localStorage.removeItem(ACTIVE_SHOP_STORAGE_KEY);
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },

  // ---------------- SHOPS ----------------
  getSavedActiveShopId() {
    return localStorage.getItem(ACTIVE_SHOP_STORAGE_KEY);
  },

  setSavedActiveShopId(shopId) {
    if (shopId) {
      localStorage.setItem(ACTIVE_SHOP_STORAGE_KEY, shopId);
    } else {
      localStorage.removeItem(ACTIVE_SHOP_STORAGE_KEY);
    }
  },

  async getShops() {
    const { data, error } = await supabase
      .from('shops')
      .select('*')
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  },

  async createShop({ name, currency = 'FCFA', whatsapp_alert_phone = '' }) {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) throw new Error('Session expirée. Reconnectez-vous.');

    const cleanName = (name || '').trim();
    if (!cleanName) throw new Error('Le nom de la boutique est obligatoire.');

    // Retry a few times in case of a rare 6-char code collision
    let lastError = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateShopCode(6);
      const { data, error } = await supabase
        .from('shops')
        .insert({
          owner_id: user.id,
          name: cleanName,
          code,
          currency: currency || 'FCFA',
          whatsapp_alert_phone: (whatsapp_alert_phone || '').trim() || null,
        })
        .select()
        .single();

      if (!error) {
        this.setSavedActiveShopId(data.id);
        return data;
      }
      lastError = error;
      if (error.code !== '23505') break;
    }

    throw lastError || new Error('Impossible de créer la boutique.');
  },

  async updateShop(shopId, updates) {
    const { data, error } = await supabase
      .from('shops')
      .update({
        name: updates.name?.trim(),
        currency: updates.currency,
        whatsapp_alert_phone: updates.whatsapp_alert_phone?.trim() || null,
      })
      .eq('id', shopId)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  // ---------------- CATEGORIES ----------------
  async getCategories(shopId) {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('shop_id', shopId)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true });
    if (error) throw error;
    return data || [];
  },

  async createCategory(shopId, name, sortOrder = 0) {
    const cleanName = (name || '').trim();
    if (!cleanName) throw new Error('Le nom de la catégorie est obligatoire.');

    const { data, error } = await supabase
      .from('categories')
      .insert({ shop_id: shopId, name: cleanName, sort_order: sortOrder })
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async updateCategory(categoryId, name) {
    const cleanName = (name || '').trim();
    if (!cleanName) throw new Error('Le nom de la catégorie est obligatoire.');

    const { data, error } = await supabase
      .from('categories')
      .update({ name: cleanName })
      .eq('id', categoryId)
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async deleteCategory(categoryId) {
    const { error } = await supabase.from('categories').delete().eq('id', categoryId);
    if (error) throw error;
  },

  // ---------------- PRODUCTS ----------------
  async getProducts(shopId, searchQuery = '') {
    let query = supabase
      .from('products')
      .select('*, categories(id, name)')
      .eq('shop_id', shopId)
      .order('name', { ascending: true });

    const cleanSearch = (searchQuery || '').trim();
    if (cleanSearch) {
      query = query.ilike('name', `%${cleanSearch}%`);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async createProduct(shopId, payload) {
    const imageUrl = await uploadProductImage(shopId, payload.image_url);
    const { data, error } = await supabase
      .from('products')
      .insert({
        shop_id: shopId,
        category_id: payload.category_id || null,
        name: payload.name.trim(),
        description: payload.description?.trim() || null,
        price: Number(payload.price),
        stock: Number(payload.stock),
        image_url: imageUrl,
        is_active: payload.is_active ?? true,
      })
      .select('*, categories(id, name)')
      .single();
    if (error) throw error;
    return data;
  },

  async updateProduct(shopId, productId, payload) {
    const imageUrl = await uploadProductImage(shopId, payload.image_url);
    const { data, error } = await supabase
      .from('products')
      .update({
        category_id: payload.category_id || null,
        name: payload.name.trim(),
        description: payload.description?.trim() || null,
        price: Number(payload.price),
        stock: Number(payload.stock),
        image_url: imageUrl,
        is_active: payload.is_active ?? true,
      })
      .eq('id', productId)
      .select('*, categories(id, name)')
      .single();
    if (error) throw error;
    return data;
  },

  async deleteProduct(productId) {
    const { error } = await supabase.from('products').delete().eq('id', productId);
    if (error) throw error;
  },

  // ---------------- ORDERS ----------------
  async getOrders(shopId, statusFilter = 'all') {
    let query = supabase
      .from('orders')
      .select(
        `
        *,
        customers ( id, name, wa_id ),
        order_items ( id, product_id, name_snapshot, unit_price, qty )
      `
      )
      .eq('shop_id', shopId)
      .order('created_at', { ascending: false });

    if (statusFilter && statusFilter !== 'all') {
      query = query.eq('status', statusFilter);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async updateOrderStatus(orderId, status) {
    const { data, error } = await supabase
      .from('orders')
      .update({ status })
      .eq('id', orderId)
      .select(
        `
        *,
        customers ( id, name, wa_id ),
        order_items ( id, product_id, name_snapshot, unit_price, qty )
      `
      )
      .single();
    if (error) throw error;
    return data;
  },
};
