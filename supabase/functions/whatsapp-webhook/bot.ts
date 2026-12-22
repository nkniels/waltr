import type { WhatsAppReply } from './whatsapp.ts';

export type ConversationState =
  | 'START'
  | 'CHOOSE_CATEGORY'
  | 'CHOOSE_PRODUCT'
  | 'CART'
  | 'ASK_ADDRESS'
  | 'CONFIRM'
  | 'DONE';

export interface CartItem {
  product_id: string;
  name: string;
  unit_price: number;
  qty: number;
}

interface ShopRow {
  id: string;
  name: string;
  code: string;
  currency: string;
}

interface ConversationRow {
  id: string;
  wa_id: string;
  shop_id: string | null;
  state: ConversationState;
  cart: CartItem[] | null;
}

function formatMoney(amount: number, currency = 'FCFA'): string {
  return `${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ${currency}`;
}

function formatCartText(cart: CartItem[], currency: string): string {
  if (!cart.length) return 'Votre panier est vide.';
  const lines = cart.map(
    (item) => `• ${item.qty}× ${item.name} — ${formatMoney(item.unit_price * item.qty, currency)}`
  );
  const total = cart.reduce((sum, i) => sum + i.unit_price * i.qty, 0);
  return `${lines.join('\n')}\n\nTotal : *${formatMoney(total, currency)}*`;
}

/**
 * Extracts a 6-character alphanumeric shop code from free text if present.
 */
function extractCandidateCode(text: string): string | null {
  const match = text.trim().toUpperCase().match(/\b([A-Z0-9]{6})\b/);
  return match ? match[1] : null;
}

// deno-lint-ignore no-explicit-any
export async function handleIncomingMessage(
  supabase: any,
  input: {
    waId: string;
    customerName?: string;
    text: string;
    interactiveId?: string;
  }
): Promise<WhatsAppReply[]> {
  const replies: WhatsAppReply[] = [];
  const rawText = (input.text || '').trim();
  const cmd = (input.interactiveId || rawText).trim().toLowerCase();

  // 1. Load or create conversation
  let { data: conv } = await supabase
    .from('conversations')
    .select('*')
    .eq('wa_id', input.waId)
    .maybeSingle();

  if (!conv) {
    const { data: created, error } = await supabase
      .from('conversations')
      .insert({ wa_id: input.waId, state: 'START', cart: [] })
      .select()
      .single();
    if (error) throw error;
    conv = created as ConversationRow;
  }

  let cart: CartItem[] = Array.isArray(conv.cart) ? conv.cart : [];

  // 2. Check if customer sent a shop code (switch or bind shop)
  const candidateCode = extractCandidateCode(rawText);
  let activeShop: ShopRow | null = null;

  if (candidateCode) {
    const { data: matchedShop } = await supabase
      .from('shops')
      .select('id, name, code, currency')
      .eq('code', candidateCode)
      .eq('is_active', true)
      .maybeSingle();

    if (matchedShop) {
      activeShop = matchedShop;
      // Switching shop resets cart & state
      if (conv.shop_id !== matchedShop.id) {
        cart = [];
        await supabase
          .from('conversations')
          .update({
            shop_id: matchedShop.id,
            state: 'START',
            cart: [],
            updated_at: new Date().toISOString(),
          })
          .eq('id', conv.id);
        conv.shop_id = matchedShop.id;
        conv.state = 'START';
      }
    }
  }

  if (!activeShop && conv.shop_id) {
    const { data: existingShop } = await supabase
      .from('shops')
      .select('id, name, code, currency')
      .eq('id', conv.shop_id)
      .maybeSingle();
    activeShop = existingShop;
  }

  if (!activeShop) {
    replies.push({
      type: 'text',
      to: input.waId,
      body:
        'Bienvenue sur Walter 👋\n\nDe quelle boutique s\'agit-il ? Envoyez le *code à 6 caractères* de la boutique ou utilisez son lien WhatsApp.',
    });
    return replies;
  }

  const shopPrefix = `*${activeShop.name}*\n\n`;
  const currency = activeShop.currency || 'FCFA';

  const saveState = async (state: ConversationState, nextCart: CartItem[] = cart) => {
    await supabase
      .from('conversations')
      .update({
        state,
        cart: nextCart,
        updated_at: new Date().toISOString(),
      })
      .eq('id', conv.id);
  };

  const showCategories = async () => {
    const { data: categories } = await supabase
      .from('categories')
      .select('id, name')
      .eq('shop_id', activeShop!.id)
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true })
      .limit(10);

    if (!categories?.length) {
      // No categories -> show products directly
      await showProducts(null);
      return;
    }

    await saveState('CHOOSE_CATEGORY');
    replies.push({
      type: 'list',
      to: input.waId,
      body: `${shopPrefix}Choisissez une catégorie pour voir les articles :`,
      buttonText: 'Catégories',
      rows: categories.map((c: { id: string; name: string }) => ({
        id: `cat:${c.id}`,
        title: c.name,
      })),
    });
  };

  const showProducts = async (categoryId: string | null) => {
    let query = supabase
      .from('products')
      .select('id, name, price, stock')
      .eq('shop_id', activeShop!.id)
      .eq('is_active', true)
      .gt('stock', 0)
      .order('name', { ascending: true })
      .limit(10);

    if (categoryId) {
      query = query.eq('category_id', categoryId);
    }

    const { data: products } = await query;

    if (!products?.length) {
      replies.push({
        type: 'buttons',
        to: input.waId,
        body: `${shopPrefix}Aucun article disponible dans cette catégorie pour le moment.`,
        buttons: [{ id: 'cmd:menu', title: 'Menu' }],
      });
      await saveState('START');
      return;
    }

    await saveState('CHOOSE_PRODUCT');
    replies.push({
      type: 'list',
      to: input.waId,
      body: `${shopPrefix}Sélectionnez un article à ajouter au panier :`,
      buttonText: 'Voir articles',
      rows: products.map((p: { id: string; name: string; price: number; stock: number }) => ({
        id: `prod:${p.id}`,
        title: p.name,
        description: `${formatMoney(p.price, currency)} • ${p.stock} en stock`,
      })),
    });
  };

  const showCart = async (nextCart: CartItem[]) => {
    await saveState('CART', nextCart);
    if (!nextCart.length) {
      replies.push({
        type: 'buttons',
        to: input.waId,
        body: `${shopPrefix}Votre panier est vide.`,
        buttons: [{ id: 'cmd:menu', title: 'Voir le catalogue' }],
      });
      return;
    }

    replies.push({
      type: 'buttons',
      to: input.waId,
      body: `${shopPrefix}🛒 *Votre panier :*\n${formatCartText(nextCart, currency)}`,
      buttons: [
        { id: 'cart:add', title: 'Ajouter' },
        { id: 'cart:validate', title: 'Valider' },
        { id: 'cmd:annuler', title: 'Annuler' },
      ],
    });
  };

  // 3. Global fallback commands: menu, panier, annuler
  if (cmd === 'annuler' || cmd === 'cmd:annuler') {
    cart = [];
    await saveState('START', []);
    replies.push({
      type: 'buttons',
      to: input.waId,
      body: `${shopPrefix}Commande annulée et panier vidé.`,
      buttons: [{ id: 'cmd:menu', title: 'Voir le catalogue' }],
    });
    return replies;
  }

  if (cmd === 'panier' || cmd === 'cmd:panier') {
    await showCart(cart);
    return replies;
  }

  if (cmd === 'menu' || cmd === 'cmd:menu' || conv.state === 'START' || candidateCode) {
    await showCategories();
    return replies;
  }

  // 4. State machine transitions
  if (conv.state === 'CHOOSE_CATEGORY') {
    const catId = input.interactiveId?.startsWith('cat:')
      ? input.interactiveId.slice(4)
      : null;

    if (catId) {
      await showProducts(catId);
    } else {
      await showCategories();
    }
    return replies;
  }

  if (conv.state === 'CHOOSE_PRODUCT') {
    const prodId = input.interactiveId?.startsWith('prod:')
      ? input.interactiveId.slice(5)
      : null;

    if (!prodId) {
      replies.push({
        type: 'text',
        to: input.waId,
        body: `${shopPrefix}Veuillez choisir un article dans la liste (ou tapez *menu* pour revenir).`,
      });
      return replies;
    }

    const { data: product } = await supabase
      .from('products')
      .select('id, name, price, stock')
      .eq('id', prodId)
      .eq('shop_id', activeShop.id)
      .maybeSingle();

    if (!product || product.stock <= 0) {
      replies.push({
        type: 'buttons',
        to: input.waId,
        body: `${shopPrefix}Désolé, cet article est en rupture de stock.`,
        buttons: [{ id: 'cmd:menu', title: 'Menu' }],
      });
      return replies;
    }

    const existing = cart.find((i) => i.product_id === product.id);
    if (existing) {
      if (existing.qty + 1 > product.stock) {
        replies.push({
          type: 'text',
          to: input.waId,
          body: `${shopPrefix}Stock maximum atteint pour *${product.name}* (${product.stock}).`,
        });
        await showCart(cart);
        return replies;
      }
      existing.qty += 1;
    } else {
      cart.push({
        product_id: product.id,
        name: product.name,
        unit_price: Number(product.price),
        qty: 1,
      });
    }

    await showCart(cart);
    return replies;
  }

  if (conv.state === 'CART') {
    if (cmd === 'cart:add' || cmd === 'ajouter') {
      await showCategories();
      return replies;
    }

    if (cmd === 'cart:validate' || cmd === 'valider') {
      if (!cart.length) {
        await showCategories();
        return replies;
      }
      await saveState('ASK_ADDRESS');
      replies.push({
        type: 'text',
        to: input.waId,
        body: `${shopPrefix}📍 Quelle est votre *adresse de livraison* ?`,
      });
      return replies;
    }

    await showCart(cart);
    return replies;
  }

  if (conv.state === 'ASK_ADDRESS') {
    if (!rawText || rawText.length < 3) {
      replies.push({
        type: 'text',
        to: input.waId,
        body: `${shopPrefix}Merci d'indiquer une adresse de livraison valide.`,
      });
      return replies;
    }

    // Store pending address temporarily as a note? Better: pass in reply or store in cart?
    // Since conversations table has (id, wa_id, shop_id, state, cart, updated_at),
    // we encode pending_address in a special cart metadata or confirm directly.
    // Let's keep cart items pure and store address in a lightweight wrapper or confirm on next step.
    // Actually, let's check: conversations.cart is jsonb, so we can store address on a __meta item or pass it cleanly.
    const cartWithAddress = [
      ...cart.filter((i) => i.product_id !== '__meta__'),
      { product_id: '__meta__', name: rawText, unit_price: 0, qty: 0 },
    ];
    await saveState('CONFIRM', cartWithAddress);

    replies.push({
      type: 'buttons',
      to: input.waId,
      body: `${shopPrefix}📋 *Récapitulatif de votre commande :*\n${formatCartText(cart, currency)}\n\n📍 Livraison : *${rawText}*`,
      buttons: [
        { id: 'order:confirm', title: 'Confirmer' },
        { id: 'cmd:panier', title: 'Modifier panier' },
        { id: 'cmd:annuler', title: 'Annuler' },
      ],
    });
    return replies;
  }

  if (conv.state === 'CONFIRM') {
    if (cmd !== 'order:confirm' && cmd !== 'confirmer') {
      await showCart(cart.filter((i) => i.product_id !== '__meta__'));
      return replies;
    }

    const meta = cart.find((i) => i.product_id === '__meta__');
    const items = cart.filter((i) => i.product_id !== '__meta__' && i.qty > 0);
    const address = meta?.name || 'À préciser';

    if (!items.length) {
      await saveState('START', []);
      await showCategories();
      return replies;
    }

    // Upsert customer
    let { data: customer } = await supabase
      .from('customers')
      .select('id')
      .eq('shop_id', activeShop.id)
      .eq('wa_id', input.waId)
      .maybeSingle();

    if (!customer) {
      const { data: createdCust, error: custErr } = await supabase
        .from('customers')
        .insert({
          shop_id: activeShop.id,
          wa_id: input.waId,
          name: input.customerName || input.waId,
        })
        .select('id')
        .single();
      if (custErr) throw custErr;
      customer = createdCust;
    }

    const total = items.reduce((sum, i) => sum + i.unit_price * i.qty, 0);

    // Create order
    const { data: order, error: orderErr } = await supabase
      .from('orders')
      .insert({
        shop_id: activeShop.id,
        customer_id: customer.id,
        status: 'nouvelle',
        total,
        address,
      })
      .select('id')
      .single();
    if (orderErr) throw orderErr;

    // Create order_items + decrement stock
    const orderItemsPayload = items.map((i) => ({
      order_id: order.id,
      product_id: i.product_id,
      name_snapshot: i.name,
      unit_price: i.unit_price,
      qty: i.qty,
    }));
    const { error: itemsErr } = await supabase.from('order_items').insert(orderItemsPayload);
    if (itemsErr) throw itemsErr;

    for (const item of items) {
      const { data: prod } = await supabase
        .from('products')
        .select('stock')
        .eq('id', item.product_id)
        .single();
      if (prod) {
        await supabase
          .from('products')
          .update({ stock: Math.max(0, Number(prod.stock) - item.qty) })
          .eq('id', item.product_id);
      }
    }

    // Reset conversation to START
    await saveState('START', []);

    const shortOrderId = String(order.id).slice(0, 8).toUpperCase();
    replies.push({
      type: 'text',
      to: input.waId,
      body: `${shopPrefix}✅ *Commande #${shortOrderId} confirmée !*\n\nTotal : *${formatMoney(total, currency)}*\nMerci pour votre confiance. Tapez *menu* pour passer une nouvelle commande.`,
    });
    return replies;
  }

  await showCategories();
  return replies;
}

