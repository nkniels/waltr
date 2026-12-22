# Walter — Option 2 : Connexion WhatsApp par QR Code (Evolution API / WAHA)

Zéro compte Meta Developer requis. Vous connectez un numéro WhatsApp Business dédié en scannant un QR code.

---

## 1. Déployer la passerelle WhatsApp Web (au choix)

### Option A — WAHA (le plus léger, 1 seul conteneur Docker)
Sur un VPS, Railway, Render ou votre machine :
```bash
docker run -d --name walter-waha -p 3000:3000 devlikeapro/waha
```
1. Ouvrez `http://<votre-serveur>:3000/dashboard` (ou `GET /api/screenshot?session=default`).
2. Scannez le QR code avec le téléphone WhatsApp Business dédié à Walter.
3. Configurez le webhook WAHA vers :
   `https://udjxttittsfqpdwzlmeo.supabase.co/functions/v1/whatsapp-web-webhook?secret=<VOTRE_SECRET>`
   (événement : `message`).

### Option B — Evolution API v2
Déployez `atendai/evolution-api:latest` (Docker / Railway / Render), créez une instance nommée `walter`, scannez le QR code, puis définissez le webhook de l'instance sur :
- **URL :** `https://udjxttittsfqpdwzlmeo.supabase.co/functions/v1/whatsapp-web-webhook?secret=<VOTRE_SECRET>`
- **Événement :** `MESSAGES_UPSERT`

---

## 2. Secrets à configurer sur Supabase Edge Functions

```cmd
npx supabase secrets set WA_PROVIDER=waha
npx supabase secrets set WA_WEB_API_URL=https://votre-serveur-waha-ou-evolution
npx supabase secrets set WA_WEB_API_KEY=votre_cle_api
npx supabase secrets set WA_WEB_INSTANCE=default
npx supabase secrets set WA_WEB_WEBHOOK_SECRET=votre_secret_webhook
```
*(Pour Evolution API, mettez `WA_PROVIDER=evolution` et `WA_WEB_INSTANCE=walter`.)*

---

## 3. Déployer les fonctions

```cmd
npx supabase functions deploy whatsapp-web-webhook --no-verify-jwt
npx supabase functions deploy seller-alerts --no-verify-jwt
```

---

## 4. Règles anti-blocage du numéro partagé
- Utilisez un **numéro WhatsApp Business dédié** à Walter (pas votre numéro personnel).
- Ne envoyez **jamais** de messages non sollicités ou de campagnes en masse.
- Le bot répond uniquement aux clients qui écrivent en premier (avec un délai naturel de ~700 ms).

