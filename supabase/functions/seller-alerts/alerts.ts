export interface TemplateComponent {
  type: 'body';
  parameters: Array<{ type: 'text'; text: string }>;
}

function formatMoney(amount: number, currency = 'FCFA'): string {
  return `${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ${currency}`;
}

export async function sendWhatsAppUtilityOrText(
  to: string,
  templateName: string,
  templateParams: string[],
  fallbackText: string,
  config: {
    token?: string;
    phoneNumberId?: string;
    simulate?: boolean;
    provider?: string;
    waWebApiUrl?: string;
    waWebApiKey?: string;
    waWebInstance?: string;
  }
) {
  const cleanTo = to.replace(/\D/g, '');
  if (!cleanTo) return { skipped: true, reason: 'invalid_phone' };

  if (config.simulate) {
    return {
      simulated: true,
      to: cleanTo,
      template: templateName,
      params: templateParams,
      preview: fallbackText,
    };
  }

  // Option 2: Evolution API or WAHA
  const provider = (config.provider || '').toLowerCase();
  if ((provider === 'evolution' || provider === 'waha') && config.waWebApiUrl) {
    const base = config.waWebApiUrl.replace(/\/+$/, '');
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };

    if (provider === 'waha') {
      if (config.waWebApiKey) headers['X-Api-Key'] = config.waWebApiKey;
      const res = await fetch(`${base}/api/sendText`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          session: config.waWebInstance || 'default',
          chatId: `${cleanTo}@c.us`,
          text: fallbackText,
        }),
      });
      return { sent: res.ok, mode: 'waha', status: res.status, to: cleanTo };
    }

    if (config.waWebApiKey) headers['apikey'] = config.waWebApiKey;
    const res = await fetch(
      `${base}/message/sendText/${config.waWebInstance || 'walter'}`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          number: cleanTo,
          text: fallbackText,
          delay: 700,
        }),
      }
    );
    return { sent: res.ok, mode: 'evolution', status: res.status, to: cleanTo };
  }

  if (!config.token || !config.phoneNumberId) {
    return {
      simulated: true,
      to: cleanTo,
      template: templateName,
      params: templateParams,
      preview: fallbackText,
    };
  }

  const components: TemplateComponent[] = [
    {
      type: 'body',
      parameters: templateParams.map((text) => ({ type: 'text', text })),
    },
  ];

  const templateRes = await fetch(
    `https://graph.facebook.com/v21.0/${config.phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: cleanTo,
        type: 'template',
        template: {
          name: templateName,
          language: { code: 'fr' },
          components,
        },
      }),
    }
  );

  if (templateRes.ok) {
    return { sent: true, mode: 'template', to: cleanTo };
  }

  const textRes = await fetch(
    `https://graph.facebook.com/v21.0/${config.phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: cleanTo,
        type: 'text',
        text: { body: fallbackText },
      }),
    }
  );

  return {
    sent: textRes.ok,
    mode: 'text_fallback',
    status: textRes.status,
    to: cleanTo,
  };
}

// deno-lint-ignore no-explicit-any
export async function buildNewOrderAlert(supabase: any, orderId: string, dashboardUrl: string) {
  const { data: order, error } = await supabase
    .from('orders')
    .select(
      `
      id, total, address, created_at,
      shops ( id, name, currency, whatsapp_alert_phone ),
      customers ( name, wa_id ),
      order_items ( name_snapshot, qty, unit_price )
    `
    )
    .eq('id', orderId)
    .single();

  if (error || !order) {
    throw new Error(error?.message || 'Order not found');
  }

  const shop = order.shops;
  if (!shop?.whatsapp_alert_phone) {
    return { skipped: true as const, reason: 'no_whatsapp_alert_phone' };
  }

  const shortId = String(order.id).slice(0, 8).toUpperCase();
  const currency = shop.currency || 'FCFA';
  const totalStr = formatMoney(Number(order.total || 0), currency);
  const customerLabel = order.customers?.name || order.customers?.wa_id || 'Client';
  const itemsSummary = (order.order_items || [])
    .map((i: { qty: number; name_snapshot: string }) => `${i.qty}× ${i.name_snapshot}`)
    .join(', ');

  const fallbackText =
    `🛍️ *Nouvelle commande #${shortId}* (${shop.name})\n` +
    `Client : ${customerLabel}\n` +
    `Articles : ${itemsSummary || '-'}\n` +
    `Total : *${totalStr}*\n` +
    `Adresse : ${order.address || '-'}\n\n` +
    `👉 Gérer : ${dashboardUrl}`;

  return {
    to: shop.whatsapp_alert_phone as string,
    templateName: 'walter_new_order',
    templateParams: [shop.name, shortId, totalStr, customerLabel, dashboardUrl],
    fallbackText,
  };
}

// deno-lint-ignore no-explicit-any
export async function buildDailySummaries(supabase: any, shopId?: string) {
  let shopsQuery = supabase
    .from('shops')
    .select('id, name, currency, whatsapp_alert_phone')
    .eq('is_active', true)
    .not('whatsapp_alert_phone', 'is', null);

  if (shopId) {
    shopsQuery = shopsQuery.eq('id', shopId);
  }

  const { data: shops, error } = await shopsQuery;
  if (error) throw error;

  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const startIso = startOfDay.toISOString();

  const results = [];
  for (const shop of shops || []) {
    const { data: todayOrders } = await supabase
      .from('orders')
      .select('id, total')
      .eq('shop_id', shop.id)
      .gte('created_at', startIso);

    const { data: outOfStock } = await supabase
      .from('products')
      .select('name')
      .eq('shop_id', shop.id)
      .eq('is_active', true)
      .eq('stock', 0)
      .limit(10);

    const orderCount = todayOrders?.length || 0;
    const totalRevenue = (todayOrders || []).reduce(
      (sum: number, o: { total: number }) => sum + Number(o.total || 0),
      0
    );
    const currency = shop.currency || 'FCFA';
    const totalStr = formatMoney(totalRevenue, currency);
    const outNames =
      outOfStock?.length > 0
        ? outOfStock.map((p: { name: string }) => p.name).join(', ')
        : 'Aucun';

    const fallbackText =
      `📊 *Résumé du jour — ${shop.name}*\n` +
      `Commandes : *${orderCount}*\n` +
      `Total : *${totalStr}*\n` +
      `Ruptures de stock : ${outNames}`;

    results.push({
      shopId: shop.id as string,
      to: shop.whatsapp_alert_phone as string,
      templateName: 'walter_daily_summary',
      templateParams: [shop.name, String(orderCount), totalStr, outNames],
      fallbackText,
    });
  }

  return results;
}

