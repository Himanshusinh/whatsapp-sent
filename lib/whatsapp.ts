const WHATSAPP_API = `https://graph.facebook.com/v20.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}`;

const headers = () => ({
  Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
});

/**
 * Checks if the application is running in mock mode for WhatsApp API calls.
 */
export function isMockMode(): boolean {
  return (
    !process.env.WHATSAPP_ACCESS_TOKEN ||
    process.env.WHATSAPP_ACCESS_TOKEN === 'mock_access_token' ||
    !process.env.WHATSAPP_PHONE_NUMBER_ID ||
    process.env.WHATSAPP_PHONE_NUMBER_ID === 'mock_phone_number_id'
  );
}

/**
 * Uploads an image once to the Meta WhatsApp Business Account, returning a media ID.
 */
export async function uploadMedia(fileBuffer: Buffer, mimeType: string): Promise<string> {
  if (isMockMode()) {
    console.log('[WhatsApp API Mock] Uploading media to WhatsApp...');
    await new Promise((resolve) => setTimeout(resolve, 800)); // Simulate latency
    const mockMediaId = `mock_media_${Math.random().toString(36).substring(2, 10)}`;
    console.log(`[WhatsApp API Mock] Media uploaded successfully. ID: ${mockMediaId}`);
    return mockMediaId;
  }

  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(fileBuffer)], { type: mimeType }));
  form.append('messaging_product', 'whatsapp');

  const res = await fetch(`${WHATSAPP_API}/media`, {
    method: 'POST',
    headers: headers(),
    body: form,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Meta Media API error: ${JSON.stringify(data)}`);
  }
  return data.id; // media_id
}

interface SendTemplateMessageArgs {
  to: string;
  templateName: string;
  languageCode?: string;
  mediaId?: string | null;
  bodyParams: string[];
}

/**
 * Sends a templated WhatsApp message to a single contact.
 */
export async function sendTemplateMessage({
  to,
  templateName,
  languageCode = 'en',
  mediaId,
  bodyParams,
}: SendTemplateMessageArgs): Promise<string> {
  // Clean phone number: remove non-digits, and leading '+' if present
  const cleanTo = to.replace(/\D/g, '');

  if (isMockMode()) {
    console.log(`[WhatsApp API Mock] Sending template "${templateName}" to: ${cleanTo}`);
    await new Promise((resolve) => setTimeout(resolve, 200)); // Simulate network trip
    const mockWaMessageId = `wamid.HBgL${cleanTo}QFMdF5aV9k${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    console.log(`[WhatsApp API Mock] Message sent. WA Message ID: ${mockWaMessageId}`);
    
    // Automatically trigger mock webhooks asynchronously to simulate delivery/read status updates
    triggerMockStatusUpdates(mockWaMessageId);

    return mockWaMessageId;
  }

  const payload: Record<string, unknown> = {
    messaging_product: 'whatsapp',
    to: cleanTo,
    type: 'template',
    template: {
      name: templateName,
      language: { code: languageCode },
      components: [
        ...(mediaId
          ? [
              {
                type: 'header',
                parameters: [{ type: 'image', image: { id: mediaId } }],
              },
            ]
          : []),
        {
          type: 'body',
          parameters: bodyParams.map((text) => ({ type: 'text', text })),
        },
      ],
    },
  };

  const res = await fetch(`${WHATSAPP_API}/messages`, {
    method: 'POST',
    headers: {
      ...headers(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Meta Message API error: ${JSON.stringify(data)}`);
  }

  return data.messages[0].id; // wa_message_id
}

/**
 * Simulates status updates from Meta (sent -> delivered -> read) asynchronously in mock mode.
 */
function triggerMockStatusUpdates(waMessageId: string) {
  const host = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  
  // Sent status (occurs immediately, already updated by send endpoint, but we can hit webhook)
  // Let's simulate 'delivered' after 1.5 seconds, and 'read' after 3.5 seconds.
  
  const updateStatus = async (status: 'delivered' | 'read') => {
    try {
      const payload = {
        object: 'whatsapp_business_account',
        entry: [
          {
            id: 'mock_waba_id',
            changes: [
              {
                value: {
                  messaging_product: 'whatsapp',
                  metadata: {
                    display_phone_number: '16505553333',
                    phone_number_id: 'mock_phone_number_id'
                  },
                  statuses: [
                    {
                      id: waMessageId,
                      status: status,
                      timestamp: Math.floor(Date.now() / 1000).toString(),
                      recipient_id: waMessageId.split('L')[1]?.substring(0, 12) || '919999999999'
                    }
                  ]
                },
                field: 'messages'
              }
            ]
          }
        ]
      };

      // Since we need to sign the request if we check signatures, we can skip signature check
      // in the webhook if we detect it's a mock request, or we can sign it using process.env.WHATSAPP_APP_SECRET
      const rawBody = JSON.stringify(payload);
      const crypto = await import('crypto');
      const signature = crypto
        .createHmac('sha256', process.env.WHATSAPP_APP_SECRET || 'mock_app_secret')
        .update(rawBody)
        .digest('hex');

      await fetch(`${host}/api/webhooks/whatsapp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Hub-Signature-256': `sha256=${signature}`
        },
        body: rawBody
      });
    } catch (err) {
      console.warn('[WhatsApp API Mock] Failed to simulate webhook status update:', err);
    }
  };

  // Schedule status changes
  setTimeout(() => updateStatus('delivered'), 1500);
  setTimeout(() => updateStatus('read'), 3500);
}
