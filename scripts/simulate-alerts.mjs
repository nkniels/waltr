import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { buildDailySummaries } from '../supabase/functions/seller-alerts/alerts.ts';

function loadEnv() {
  if (!fs.existsSync('.env')) return {};
  return Object.fromEntries(
    fs
      .readFileSync('.env', 'utf8')
      .split(/\r?\n/)
      .filter((l) => l && !l.startsWith('#') && l.includes('='))
      .map((l) => {
        const idx = l.indexOf('=');
        return [l.slice(0, idx).trim(), l.slice(idx + 1).trim()];
      })
  );
}

async function main() {
  const env = loadEnv();
  const url = env.VITE_SUPABASE_URL;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = env.VITE_SUPABASE_ANON_KEY;

  const supabase = createClient(url, serviceKey || anonKey);

  if (!serviceKey) {
    const { error } = await supabase.auth.signInWithPassword({
      email: env.SIM_SELLER_EMAIL || 'test1@walter-dev.com',
      password: env.SIM_SELLER_PASSWORD || '4walter-devK#@159',
    });
    if (error) {
      console.error('Auth error:', error.message);
      process.exit(1);
    }
  }

  console.log('=== Walter Phase 5 Alert Simulator ===');
  const summaries = await buildDailySummaries(supabase);

  if (!summaries.length) {
    console.log(
      'Aucune boutique active avec whatsapp_alert_phone renseigné. Ajoutez votre numéro dans Boutique & Compte sur waltr.web.app.'
    );
  } else {
    for (const s of summaries) {
      console.log(`\n📱 Destinataire: ${s.to} (template: ${s.templateName})`);
      console.log(s.fallbackText);
    }
  }

  if (!serviceKey) await supabase.auth.signOut();
}

main().catch((err) => {
  console.error('Alert simulation error:', err);
  process.exit(1);
});
