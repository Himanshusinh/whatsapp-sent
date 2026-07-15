import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { sendTemplateMessage } from '@/lib/whatsapp';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const campaignId = parseInt(id, 10);
    const { contactIds } = await req.json();

    if (!Array.isArray(contactIds) || contactIds.length === 0) {
      return NextResponse.json(
        { error: 'Invalid payload. "contactIds" must be a non-empty array.' },
        { status: 400 }
      );
    }

    // 1. Fetch Campaign
    const campaignResult = await pool.query('SELECT * FROM campaigns WHERE id = $1', [campaignId]);
    if (campaignResult.rows.length === 0) {
      return NextResponse.json({ error: 'Campaign not found.' }, { status: 404 });
    }
    const campaign = campaignResult.rows[0];

    // 2. Fetch Selected Contacts who are opted-in
    const contactsResult = await pool.query(
      'SELECT id, name, phone_number FROM contacts WHERE id = ANY($1) AND opted_in = true',
      [contactIds]
    );
    const contacts = contactsResult.rows;

    if (contacts.length === 0) {
      return NextResponse.json(
        { error: 'No opted-in contacts found to receive the message.' },
        { status: 400 }
      );
    }

    // 3. Insert queued message rows first to give the UI immediate feedback
    const messageJobs = [];
    for (const contact of contacts) {
      const result = await pool.query(
        `INSERT INTO messages (campaign_id, contact_id, status) 
         VALUES ($1, $2, 'queued') 
         RETURNING id`,
        [campaignId, contact.id]
      );
      messageJobs.push({
        messageDbId: result.rows[0].id,
        contact,
      });
    }

    // 4. Trigger processing in the background (fire-and-forget)
    processQueueInBackground(campaign, messageJobs).catch((err) => {
      console.error('Fatal error in background queue worker:', err);
    });

    return NextResponse.json({ queued: contacts.length });
  } catch (error: unknown) {
    console.error('Failed to trigger broadcast:', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unknown error' }, { status: 500 });
  }
}

interface CampaignData {
  name: string;
  template_name: string;
  image_media_id: string | null;
  body_text: string;
}

interface ContactJobData {
  name: string;
  phone_number: string;
}

/**
 * Background worker that sequentially sends templates to Meta.
 * Implements a rate-limiting sleep delay of 300ms (~3 messages/second).
 */
async function processQueueInBackground(
  campaign: CampaignData,
  jobs: Array<{ messageDbId: number; contact: ContactJobData }>
) {
  console.log(`[Queue Worker] Starting broadcast for Campaign: ${campaign.name} (${jobs.length} recipients)`);

  for (const job of jobs) {
    const { messageDbId, contact } = job;
    try {
      // Send message via Meta WhatsApp API helper
      const waMessageId = await sendTemplateMessage({
        to: contact.phone_number,
        templateName: campaign.template_name,
        mediaId: campaign.image_media_id,
        bodyParams: [contact.name, campaign.body_text], // matches {{1}}, {{2}}
      });

      // Update message row to 'sent' status
      await pool.query(
        `UPDATE messages 
         SET status = 'sent', wa_message_id = $1, sent_at = now(), updated_at = now()
         WHERE id = $2`,
        [waMessageId, messageDbId]
      );
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Unknown send error';
      console.error(`[Queue Worker] Send failed for contact ${contact.phone_number}:`, err);
      
      // Update message row to 'failed' status
      await pool.query(
        `UPDATE messages 
         SET status = 'failed', error_message = $1, updated_at = now()
         WHERE id = $2`,
        [errMsg, messageDbId]
      );
    }

    // Rate-limiting delay to stay under Meta rate limits
    await sleep(300);
  }

  console.log(`[Queue Worker] Finished broadcast for Campaign: ${campaign.name}`);
}
