export interface WhatsAppReply {
  type: 'text' | 'buttons' | 'list';
  to: string;
  body: string;
  buttons?: Array<{ id: string; title: string }>;
  buttonText?: string;
  rows?: Array<{ id: string; title: string; description?: string }>;
}

/**
 * Verifies Meta's X-Hub-Signature-256 HMAC-SHA256 header.
 */
export async function verifyMetaSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string
): Promise<boolean> {
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
    return false;
  }

  const expectedHex = signatureHeader.slice('sha256='.length).toLowerCase();
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(appSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signatureBuffer = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(rawBody)
  );
  const actualHex = Array.from(new Uint8Array(signatureBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  if (actualHex.length !== expectedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < actualHex.length; i++) {
    diff |= actualHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Sends a Meta WhatsApp Cloud API message, or records it when in dry-run/simulation mode.
 */
export async function dispatchWhatsAppReply(
  reply: WhatsAppReply,
  config: {
    token?: string;
    phoneNumberId?: string;
    simulate?: boolean;
    outbox?: WhatsAppReply[];
  }
): Promise<void> {
  if (config.outbox) {
    config.outbox.push(reply);
  }

  if (config.simulate || !config.token || !config.phoneNumberId) {
    return;
  }

  let payload: Record<string, unknown>;

  if (reply.type === 'buttons' && reply.buttons?.length) {
    payload = {
      messaging_product: 'whatsapp',
      to: reply.to,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: reply.body },
        action: {
          buttons: reply.buttons.slice(0, 3).map((b) => ({
            type: 'reply',
            reply: { id: b.id, title: b.title.slice(0, 20) },
          })),
        },
      },
    };
  } else if (reply.type === 'list' && reply.rows?.length) {
    payload = {
      messaging_product: 'whatsapp',
      to: reply.to,
      type: 'interactive',
      interactive: {
        type: 'list',
        body: { text: reply.body },
        action: {
          button: (reply.buttonText || 'Choisir').slice(0, 20),
          sections: [
            {
              title: 'Options',
              rows: reply.rows.slice(0, 10).map((r) => ({
                id: r.id,
                title: r.title.slice(0, 24),
                description: r.description?.slice(0, 72),
              })),
            },
          ],
        },
      },
    };
  } else {
    payload = {
      messaging_product: 'whatsapp',
      to: reply.to,
      type: 'text',
      text: { body: reply.body },
    };
  }

  const res = await fetch(
    `https://graph.facebook.com/v21.0/${config.phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    console.error('WhatsApp API error:', res.status, errText);
  }
}

