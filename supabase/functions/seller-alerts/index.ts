import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  buildDailySummaries,
  buildNewOrderAlert,
  sendWhatsAppUtilityOrText,
} from './alerts.ts';

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const automationSecret = Deno.env.get('AUTOMATION_SECRET');
  const isSimulate = req.headers.get('x-walter-simulate') === 'true';

  if (automationSecret && !isSimulate) {
    const provided = req.headers.get('x-walter-automation-key');
    if (provided !== automationSecret) {
      return new Response('Unauthorized', { status: 401 });
    }
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  const body = await req.json();
  const action = body?.action;
  const dashboardUrl = Deno.env.get('DASHBOARD_URL') || 'https://waltr.web.app';
  const waConfig = {
    token: Deno.env.get('WHATSAPP_TOKEN'),
    phoneNumberId: Deno.env.get('WHATSAPP_PHONE_NUMBER_ID'),
    provider: Deno.env.get('WA_PROVIDER'),
    waWebApiUrl: Deno.env.get('WA_WEB_API_URL'),
    waWebApiKey: Deno.env.get('WA_WEB_API_KEY'),
    waWebInstance: Deno.env.get('WA_WEB_INSTANCE'),
    simulate: isSimulate,
  };

  if (action === 'new_order') {
    const orderId = body.order_id || body.record?.id;
    if (!orderId) {
      return new Response(JSON.stringify({ error: 'order_id required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const alert = await buildNewOrderAlert(supabase, orderId, dashboardUrl);
    if ('skipped' in alert && alert.skipped) {
      return new Response(JSON.stringify({ ok: true, ...alert }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const result = await sendWhatsAppUtilityOrText(
      alert.to,
      alert.templateName,
      alert.templateParams,
      alert.fallbackText,
      waConfig
    );

    return new Response(JSON.stringify({ ok: true, result }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (action === 'daily_summary') {
    const summaries = await buildDailySummaries(supabase, body.shop_id);
    const sent = [];
    for (const s of summaries) {
      const res = await sendWhatsAppUtilityOrText(
        s.to,
        s.templateName,
        s.templateParams,
        s.fallbackText,
        waConfig
      );
      sent.push({ shopId: s.shopId, ...res });
    }

    return new Response(JSON.stringify({ ok: true, count: sent.length, sent }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ error: 'Unknown action' }), {
    status: 400,
    headers: { 'Content-Type': 'application/json' },
  });
});
