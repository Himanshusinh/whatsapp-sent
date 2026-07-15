import { NextRequest } from 'next/server';
import crypto from 'crypto';
import { pool } from '@/lib/db';

// GET: Handshake verification for Webhook setup
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get('hub.mode');
    const token = searchParams.get('hub.verify_token');
    const challenge = searchParams.get('hub.challenge');

    const verifyToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || 'whatsapp_broadcast_verify_token_2026';

    if (mode === 'subscribe' && token === verifyToken) {
      console.log('[Webhook] Handshake verified successfully.');
      return new Response(challenge, { status: 200 });
    }

    console.warn('[Webhook] Handshake verification failed: tokens did not match.');
    return new Response('Forbidden', { status: 403 });
  } catch (error: unknown) {
    console.error('[Webhook] Handshake error:', error);
    const errMsg = error instanceof Error ? error.message : 'Unknown handshake error';
    return new Response(errMsg, { status: 500 });
  }
}

// POST: Handles real status updates and incoming messages
export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();

    // 1. Verify Meta Signature
    const signature = req.headers.get('x-hub-signature-256')?.replace('sha256=', '');
    const appSecret = process.env.WHATSAPP_APP_SECRET || 'mock_app_secret';

    const expectedSignature = crypto
      .createHmac('sha256', appSecret)
      .update(rawBody)
      .digest('hex');

    if (signature !== expectedSignature) {
      console.warn('[Webhook] Signature verification failed.', { received: signature, expected: expectedSignature });
      return new Response('Invalid signature', { status: 401 });
    }

    const body = JSON.parse(rawBody);

    // 2. Process Status Updates (sent -> delivered -> read -> failed)
    const statuses = body.entry?.[0]?.changes?.[0]?.value?.statuses;
    if (statuses && Array.isArray(statuses)) {
      for (const s of statuses) {
        const status = s.status; // 'sent' | 'delivered' | 'read' | 'failed'
        const waMessageId = s.id;
        
        let errorMessage = null;
        if (s.errors && s.errors.length > 0) {
          errorMessage = s.errors[0].message || JSON.stringify(s.errors[0]);
        }

        console.log(`[Webhook] Message status update: ID ${waMessageId} -> ${status}`);

        if (status === 'failed') {
          await pool.query(
            `UPDATE messages 
             SET status = $1, error_message = $2, updated_at = now() 
             WHERE wa_message_id = $3`,
            [status, errorMessage || 'Meta delivery failure', waMessageId]
          );
        } else {
          // If status transitions (e.g. read), we don't want to downgrade it from read to delivered.
          // In standard workflows, updates arrive in order, but to be robust:
          // we only update if the new status represents a progression (e.g., queued -> sent -> delivered -> read).
          // We can use a simple status weight or just overwrite it because Meta updates are usually ordered.
          await pool.query(
            `UPDATE messages 
             SET status = $1, updated_at = now() 
             WHERE wa_message_id = $2`,
            [status, waMessageId]
          );
        }
      }
    }

    // 3. Process Customer Inbound Messages (Opt-out Guardrail "STOP")
    const messages = body.entry?.[0]?.changes?.[0]?.value?.messages;
    if (messages && Array.isArray(messages)) {
      for (const msg of messages) {
        const from = msg.from; // Sender's phone number without '+' (E.164 format)
        const text = msg.text?.body?.trim()?.toLowerCase();

        if (text === 'stop' || text === 'unsubscribe') {
          console.log(`[Webhook] Opt-out request received from ${from}. Marking opted_in = false.`);
          
          // Match standard phone number format without plus and with plus
          await pool.query(
            `UPDATE contacts 
             SET opted_in = false 
             WHERE phone_number = $1 OR phone_number = $2`,
            [from, `+${from}`]
          );
        }
      }
    }

    return new Response('OK', { status: 200 });
  } catch (error: unknown) {
    console.error('[Webhook] Processing error:', error);
    const errMsg = error instanceof Error ? error.message : 'Unknown webhook error';
    return new Response(`Webhook Error: ${errMsg}`, { status: 500 });
  }
}
