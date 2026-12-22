import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { handleIncomingMessage } from '../whatsapp-webhook/bot.ts';
import type { WhatsAppReply } from '../whatsapp-webhook/whatsapp.ts';

function formatReplyAsWhatsAppText(reply: WhatsAppReply): string {
  if (reply.type === 'list' && reply.rows?.length) {
    const lines = reply.rows.map(
      (r, i) => `*${i + 1}.* ${r.title}${r.description ? ` — _${r.description}_` : ''}`
    );
    return `${reply.body}\n\n${lines.join('\n')}\n\n_Répondez par le numéro (ex: 1)_`;
  }

  if (reply.type === 'buttons' && reply.buttons?.length) {
    const lines = reply.buttons.map((b, i) => `*${i + 1}.* ${b.title}`);
    return `${reply.body}\n\n${lines.join('\n')}\n\n_Répondez par le numéro ou le mot-clé_`;
  }

  return reply.body;
}

// deno-lint-ignore no-explicit-any
function parseEvolutionOrWahaPayload(payload: any): {
  waMessageId: string;
  waId: string;
  customerName?: string;
  text: string;
} | null {
  // Evolution API v2 (messages.upsert)
  if (payload?.data?.key) {
    const key = payload.data.key;
    const remoteJid: string = key.remoteJid || '';
    if (key.fromMe || !remoteJid || remoteJid.endsWith('@g.us')) {
      return null;
    }
    const msg = payload.data.message || {};
    const text =
      msg.conversation ||
      msg.extendedTextMessage?.text ||
      msg.imageMessage?.caption ||
      '';
    if (!text.trim()) return null;

    return {
      waMessageId: key.id || `evo-${Date.now()}`,
      waId: remoteJid.split('@')[0],
      customerName: payload.data.pushName || undefined,
      text,
    };
  }

  // WAHA (message event)
  const wahaMsg = payload?.payload || payload;
  if (wahaMsg?.from) {
    const from: string = wahaMsg.from;
    if (wahaMsg.fromMe || from.endsWith('@g.us') || from === 'status@broadcast') {
      return null;
    }
    const text: string = wahaMsg.body || '';
    if (!text.trim()) return null;

    return {
      waMessageId: wahaMsg.id || `waha-${Date.now()}`,
      waId: from.split('@')[0],
      customerName: wahaMsg._data?.notifyName || undefined,
      text,
    };
  }

  return null;
}

async function sendViaWhatsAppWeb(
  to: string,
  text: string,
  config: {
    provider: string;
    baseUrl: string;
    apiKey?: string;
    instance: string;
  }
) {
  const cleanNumber = to.replace(/\D/g, '');
  const base = config.baseUrl.replace(/\/+$/, '');

  if (config.provider === 'waha') {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (config.apiKey) headers['X-Api-Key'] = config.apiKey;

    const res = await fetch(`${base}/api/sendText`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        session: config.instance || 'default',
        chatId: `${cleanNumber}@c.us`,
        text,
      }),
    });
    if (!res.ok) {
      console.error('WAHA sendText error:', res.status, await res.text());
    }
    return;
  }

  // Default: Evolution API v2
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (config.apiKey) headers['apikey'] = config.apiKey;

  const res = await fetch(`${base}/message/sendText/${config.instance || 'walter'}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      number: cleanNumber,
      text,
      delay: 700,
    }),
  });
  if (!res.ok) {
    console.error('Evolution sendText error:', res.status, await res.text());
  }
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const webhookSecret = Deno.env.get('WA_WEB_WEBHOOK_SECRET');
  const isSimulate = req.headers.get('x-walter-simulate') === 'true';

  if (webhookSecret && !isSimulate) {
    const provided =
      req.headers.get('x-walter-secret') ||
      new URL(req.url).searchParams.get('secret');
    if (provided !== webhookSecret) {
      return new Response('Unauthorized', { status: 401 });
    }
  }

  let payload: Record<string, unknown>;
  try {
    payload = await req.json();
  } catch {
    return new Response('Bad JSON', { status: 400 });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  await supabase.from('webhook_logs').insert({ payload });

  const parsed = parseEvolutionOrWahaPayload(payload);
  if (!parsed) {
    return new Response(JSON.stringify({ ok: true, ignored: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { error: dedupErr } = await supabase
    .from('processed_messages')
    .insert({ wa_message_id: parsed.waMessageId });

  if (dedupErr) {
    return new Response(JSON.stringify({ ok: true, duplicate: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const replies = await handleIncomingMessage(supabase, {
    waId: parsed.waId,
    customerName: parsed.customerName,
    text: parsed.text,
  });

  const formattedReplies = replies.map((r) => ({
    to: r.to,
    text: formatReplyAsWhatsAppText(r),
  }));

  const baseUrl = Deno.env.get('WA_WEB_API_URL') || '';
  if (!isSimulate && baseUrl) {
    const provider = (Deno.env.get('WA_PROVIDER') || 'evolution').toLowerCase();
    const apiKey = Deno.env.get('WA_WEB_API_KEY');
    const instance = Deno.env.get('WA_WEB_INSTANCE') || 'walter';

    for (const msg of formattedReplies) {
      await sendViaWhatsAppWeb(msg.to, msg.text, {
        provider,
        baseUrl,
        apiKey,
        instance,
      });
    }
  }

  return new Response(JSON.stringify({ ok: true, replies: formattedReplies }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});

