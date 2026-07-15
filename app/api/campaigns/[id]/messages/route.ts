import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const campaignId = parseInt(id, 10);

    const query = `
      SELECT 
        m.id as message_id,
        m.wa_message_id,
        m.status,
        m.error_message,
        m.sent_at,
        m.updated_at,
        c.name as contact_name,
        c.phone_number as contact_phone
      FROM messages m
      JOIN contacts c ON m.contact_id = c.id
      WHERE m.campaign_id = $1
      ORDER BY m.updated_at DESC
    `;

    const result = await pool.query(query, [campaignId]);
    return NextResponse.json(result.rows);
  } catch (error: unknown) {
    console.error('Failed to fetch campaign messages status:', error);
    const errMsg = error instanceof Error ? error.message : 'Unknown database error';
    return NextResponse.json({ error: errMsg }, { status: 500 });
  }
}
