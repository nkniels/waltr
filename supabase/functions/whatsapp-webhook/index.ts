import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  dispatchWhatsAppReply,
  verifyMetaSignature,
  type WhatsAppReply,
} from './whatsapp.ts';
import { handleIncomingMessage } from './bot.ts';

Deno.serve(async (req: Request) => {
  const url = new URL(req.url);

  // 1. Meta Webhook Verification (GET)
  if (req.method === 'GET') {
    const mode = url.searchParams.get('hub.mode');
    const token = url.searchParams.get('hub.verify_token');
    const challenge = url.searchParams.get('hub.challenge');
    const verifyToken = Deno.env.get('WHATSAPP_VERIFY_TOKEN');

    if (mode === 'subscribe' && verifyToken && token === verifyToken && challenge) {
      return new Response(challenge, { status: 200 });
    }
    return new Response('Forbidden', { status: 403 });
  }

  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const rawBody = await req.text();
  const isSimulate = req.headers.get('x-walter-simulate') === 'true';
  const appSecret = Deno.env.get('META_APP_SECRET');

  // 2. Verify X-Hub-Signature-256 when META_APP_SECRET is set (unless simulating)
  if (appSecret && !isSimulate) {
    const sig = req.headers.get('x-hub-signature-256');
    const valid = await verifyMetaSignature(rawBody, sig, appSecret);
    if (!valid) {
      return new Response('Invalid signature', { status: 401 });
    }
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return new Response('Bad JSON', { status: 400 });
  }

  // 3. Log raw webhook payload
  await supabase.from('webhook_logs').insert({ payload });

  // 4. Extract incoming WhatsApp message
  // deno-lint-ignore no-explicit-any
  const entry = (payload as any)?.entry?.[0];
  const value = entry?.changes?.[0]?.value;
  const message = value?.messages?.[0];
  const contact = value?.contacts?.[0];

  if (!message) {
    return new Response(JSON.stringify({ ok: true, ignored: 'no_message' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const waMessageId: string = message.id;
  const waId: string = message.from;
  const customerName: string | undefined = contact?.profile?.name;

  // 5. Deduplicate via processed_messages
  const { error: dedupErr } = await supabase
    .from('processed_messages')
    .insert({ wa_message_id: waMessageId });

  if (dedupErr) {
    // Duplicate webhook delivery -> ignore cleanly
    return new Response(JSON.stringify({ ok: true, duplicate: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  let text = '';
  let interactiveId: string | undefined;

  if (message.type === 'text') {
    text = message.text?.body || '';
  } else if (message.type === 'interactive') {
    const reply =
      message.interactive?.button_reply || message.interactive?.list_reply;
    interactiveId = reply?.id;
    text = reply?.title || '';
  }

  // 6. Run conversation state machine
  const replies = await handleIncomingMessage(supabase, {
    waId,
    customerName,
    text,
    interactiveId,
  });

  // 7. Dispatch outbound replies (or capture in outbox if simulating)
  const outbox: WhatsAppReply[] = [];
  const token = Deno.env.get('WHATSAPP_TOKEN');
  const phoneNumberId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID');

  for (const r of replies) {
    await dispatchWhatsAppReply(r, {
      token,
      phoneNumberId,
      simulate: isSimulate,
      outbox,
    });
  }

  return new Response(JSON.stringify({ ok: true, replies: outbox }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});

