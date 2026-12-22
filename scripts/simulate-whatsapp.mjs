import fs from 'node:fs';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { createClient } from '@supabase/supabase-js';
import { handleIncomingMessage } from '../supabase/functions/whatsapp-webhook/bot.ts';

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

/**
 * Wraps Supabase client so that if SUPABASE_SERVICE_ROLE_KEY is not set locally,
 * backend-only tables (conversations, customers, orders, order_items) are simulated
 * in-memory while shops, categories, and products are read live from Supabase.
 */
function createSimClient(supabase, hasServiceRole) {
  if (hasServiceRole) return supabase;

  const mem = {
    conversations: [],
    customers: [],
    orders: [],
    order_items: [],
  };
  let seq = 1;
  const nextId = () => `sim-${String(seq++).padStart(6, '0')}`;

  return {
    from(table) {
      if (!mem[table]) {
        return supabase.from(table);
      }

      const state = { filters: {}, limitVal: null, singleMode: null };
      const applyFilters = (rows) =>
        rows.filter((r) =>
          Object.entries(state.filters).every(([k, v]) => r[k] === v)
        );

      const builder = {
        select() {
          return builder;
        },
        eq(col, val) {
          state.filters[col] = val;
          return builder;
        },
        limit(n) {
          state.limitVal = n;
          return builder;
        },
        maybeSingle() {
          state.singleMode = 'maybe';
          return builder.then((res) => res);
        },
        single() {
          state.singleMode = 'single';
          return builder.then((res) => res);
        },
        insert(payload) {
          const rows = Array.isArray(payload) ? payload : [payload];
          const inserted = rows.map((r) => ({ id: nextId(), ...r }));
          mem[table].push(...inserted);
          return {
            select() {
              return {
                single: async () => ({ data: inserted[0], error: null }),
              };
            },
            then(resolve) {
              resolve({ data: inserted, error: null });
            },
          };
        },
        update(patch) {
          return {
            eq(col, val) {
              for (const row of mem[table]) {
                if (row[col] === val) Object.assign(row, patch);
              }
              return Promise.resolve({ data: null, error: null });
            },
          };
        },
        then(resolve) {
          let rows = applyFilters(mem[table]);
          if (state.limitVal !== null) rows = rows.slice(0, state.limitVal);
          if (state.singleMode === 'maybe') {
            return resolve({ data: rows[0] || null, error: null });
          }
          if (state.singleMode === 'single') {
            return resolve({ data: rows[0] || null, error: null });
          }
          return resolve({ data: rows, error: null });
        },
      };

      return builder;
    },
  };
}

function printReplies(replies) {
  for (const r of replies) {
    console.log('\n🤖 Walter:');
    console.log(r.body);
    if (r.type === 'list' && r.rows?.length) {
      console.log(`   [${r.buttonText || 'Liste'}]`);
      r.rows.forEach((row, idx) => {
        console.log(
          `   ${idx + 1}. ${row.title}${row.description ? ` (${row.description})` : ''}  [id: ${row.id}]`
        );
      });
    }
    if (r.type === 'buttons' && r.buttons?.length) {
      console.log(
        '   Boutons:',
        r.buttons.map((b) => `[${b.title}] (${b.id})`).join('  ')
      );
    }
  }
}

async function main() {
  const env = loadEnv();
  const url = env.VITE_SUPABASE_URL;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = env.VITE_SUPABASE_ANON_KEY;

  if (!url || (!serviceKey && !anonKey)) {
    console.error('Missing VITE_SUPABASE_URL / keys in .env');
    process.exit(1);
  }

  const rawSupabase = createClient(url, serviceKey || anonKey);

  if (!serviceKey) {
    const { error } = await rawSupabase.auth.signInWithPassword({
      email: env.SIM_SELLER_EMAIL || 'test1@walter-dev.com',
      password: env.SIM_SELLER_PASSWORD || '4walter-devK#@159',
    });
    if (error) {
      console.error('Auth error:', error.message);
      process.exit(1);
    }
  }

  const supabase = createSimClient(rawSupabase, Boolean(serviceKey));

  const { data: shops } = await rawSupabase.from('shops').select('id, name, code').limit(5);
  console.log('=== Walter WhatsApp Simulator ===');
  console.log(
    serviceKey
      ? 'Mode: LIVE Supabase (service_role)'
      : 'Mode: Hybride (catalogue réel Supabase + panier/commandes en mémoire — ajoutez SUPABASE_SERVICE_ROLE_KEY dans .env pour écrire les vraies commandes)'
  );
  console.log(
    'Boutiques disponibles:',
    shops?.length ? shops.map((s) => `${s.name} (${s.code})`).join(', ') : 'Aucune'
  );

  const isAuto = process.argv.includes('--auto');
  const waId = '237699000111';
  const customerName = 'Client Simulation';

  if (isAuto) {
    if (!shops?.length) {
      console.error('Créez au moins une boutique dans le dashboard avant --auto.');
      process.exit(1);
    }
    const shop = shops[0];
    console.log(`\n▶ Simulation automatique sur ${shop.name} (${shop.code})...`);

    const step1 = await handleIncomingMessage(supabase, {
      waId,
      customerName,
      text: shop.code,
    });
    printReplies(step1);

    const firstRow = step1.find((r) => r.rows?.length)?.rows?.[0];
    if (!firstRow) {
      console.log('\n⚠ Ajoutez au moins 1 produit en stock pour continuer la simulation.');
      if (!serviceKey) await rawSupabase.auth.signOut();
      process.exit(0);
    }

    let prodReplies = step1;
    if (firstRow.id.startsWith('cat:')) {
      console.log(`\n👤 Client choisit la catégorie: ${firstRow.title}`);
      prodReplies = await handleIncomingMessage(supabase, {
        waId,
        customerName,
        text: firstRow.title,
        interactiveId: firstRow.id,
      });
      printReplies(prodReplies);
    }

    const prodRow = prodReplies.find((r) => r.rows?.length)?.rows?.[0];
    if (!prodRow) {
      console.log('\n⚠ Aucun produit en stock trouvé dans cette catégorie.');
      if (!serviceKey) await rawSupabase.auth.signOut();
      process.exit(0);
    }

    console.log(`\n👤 Client ajoute au panier: ${prodRow.title}`);
    const cartReplies = await handleIncomingMessage(supabase, {
      waId,
      customerName,
      text: prodRow.title,
      interactiveId: prodRow.id,
    });
    printReplies(cartReplies);

    console.log('\n👤 Client clique sur: Valider');
    const addrReplies = await handleIncomingMessage(supabase, {
      waId,
      customerName,
      text: 'Valider',
      interactiveId: 'cart:validate',
    });
    printReplies(addrReplies);

    console.log('\n👤 Client envoie adresse: Akwa, Douala (face Total)');
    const confirmReplies = await handleIncomingMessage(supabase, {
      waId,
      customerName,
      text: 'Akwa, Douala (face Total)',
    });
    printReplies(confirmReplies);

    console.log('\n👤 Client clique sur: Confirmer');
    const doneReplies = await handleIncomingMessage(supabase, {
      waId,
      customerName,
      text: 'Confirmer',
      interactiveId: 'order:confirm',
    });
    printReplies(doneReplies);

    console.log('\n✅ Simulation terminée !');
    if (!serviceKey) await rawSupabase.auth.signOut();
    return;
  }

  console.log('Tapez un message (ex: le code boutique, "menu", "panier", "annuler", ou "exit" pour quitter).\n');
  const rl = readline.createInterface({ input, output });
  let lastReplies = [];

  try {
    while (true) {
      const line = (await rl.question('👤 Client > ')).trim();
      if (!line || line.toLowerCase() === 'exit') break;

      let interactiveId;
      let text = line;

      const num = Number(line);
      if (Number.isInteger(num) && num >= 1) {
        const listReply = lastReplies.find((r) => r.rows?.length);
        const picked = listReply?.rows?.[num - 1];
        if (picked) {
          interactiveId = picked.id;
          text = picked.title;
        }
      } else {
        const btnReply = lastReplies.find((r) => r.buttons?.length);
        const matchedBtn = btnReply?.buttons?.find(
          (b) => b.title.toLowerCase() === line.toLowerCase() || b.id === line
        );
        if (matchedBtn) {
          interactiveId = matchedBtn.id;
          text = matchedBtn.title;
        }
      }

      lastReplies = await handleIncomingMessage(supabase, {
        waId,
        customerName,
        text,
        interactiveId,
      });
      printReplies(lastReplies);
    }
  } finally {
    rl.close();
    if (!serviceKey) await rawSupabase.auth.signOut();
  }
}

main().catch((err) => {
  console.error('Simulation error:', err);
  process.exit(1);
});
