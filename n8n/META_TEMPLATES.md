# Meta WhatsApp Utility Templates (Phase 5)

Submit these two templates in **Meta Business Manager → WhatsApp Manager → Message Templates** under category **UTILITY** (`fr`).
Approved utility templates allow Walter to alert sellers even outside the 24-hour customer service window.

---

## 1. `walter_new_order`
- **Category:** `UTILITY`
- **Language:** French (`fr`)
- **Body:**
  ```text
  Nouvelle commande #{{2}} sur {{1}}.
  Client : {{4}}
  Total : {{3}}
  Gérez la commande ici : {{5}}
  ```
- **Example values:**
  - `{{1}}`: `Elite`
  - `{{2}}`: `A1B2C3D4`
  - `{{3}}`: `18 500 FCFA`
  - `{{4}}`: `Amina`
  - `{{5}}`: `https://waltr.web.app`

---

## 2. `walter_daily_summary`
- **Category:** `UTILITY`
- **Language:** French (`fr`)
- **Body:**
  ```text
  Résumé du jour pour {{1}} :
  Commandes : {{2}}
  Total : {{3}}
  Ruptures de stock : {{4}}
  ```
- **Example values:**
  - `{{1}}`: `Elite`
  - `{{2}}`: `4`
  - `{{3}}`: `62 000 FCFA`
  - `{{4}}`: `Robe Wax, Chemise Lin`

---

## Wiring n8n + Supabase
1. Deploy `supabase/functions/seller-alerts/index.ts` and set `AUTOMATION_SECRET`, `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, and `DASHBOARD_URL=https://waltr.web.app` in Supabase Edge Function Secrets.
2. In n8n, set environment variable `WALTER_AUTOMATION_SECRET` to the same secret, then import:
   - `n8n/walter-new-order-alert.json`
   - `n8n/walter-daily-summary.json`
3. In Supabase Dashboard → **Database → Webhooks**, create a webhook on `orders` (`INSERT`) pointing to the n8n `Supabase Orders Webhook` URL.

