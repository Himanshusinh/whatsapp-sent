import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { uploadMedia } from '@/lib/whatsapp';

// GET: Fetch all campaigns with message stats
export async function GET() {
  try {
    const query = `
      SELECT 
        c.id, 
        c.name, 
        c.template_name, 
        c.body_text, 
        c.image_media_id, 
        c.created_at,
        COUNT(m.id) as total_messages,
        COUNT(CASE WHEN m.status = 'sent' THEN 1 END) as sent_count,
        COUNT(CASE WHEN m.status = 'delivered' THEN 1 END) as delivered_count,
        COUNT(CASE WHEN m.status = 'read' THEN 1 END) as read_count,
        COUNT(CASE WHEN m.status = 'failed' THEN 1 END) as failed_count
      FROM campaigns c
      LEFT JOIN messages m ON c.id = m.campaign_id
      GROUP BY c.id
      ORDER BY c.created_at DESC
    `;
    const result = await pool.query(query);
    return NextResponse.json(result.rows);
  } catch (error: unknown) {
    console.error('Failed to fetch campaigns:', error);
    const errMsg = error instanceof Error ? error.message : 'Unknown database error';
    return NextResponse.json({ error: errMsg }, { status: 500 });
  }
}

// POST: Create a new campaign
export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const name = formData.get('name') as string;
    const templateName = formData.get('templateName') as string;
    const bodyText = formData.get('bodyText') as string || '';
    const imageFile = formData.get('image') as File | null;

    if (!name || !templateName) {
      return NextResponse.json(
        { error: 'Campaign name and template name are required.' },
        { status: 400 }
      );
    }

    let mediaId: string | null = null;

    if (imageFile && imageFile.size > 0) {
      try {
        const buffer = Buffer.from(await imageFile.arrayBuffer());
        mediaId = await uploadMedia(buffer, imageFile.type);
      } catch (err: unknown) {
        console.error('Meta Media Upload failed:', err);
        const errMsg = err instanceof Error ? err.message : 'Unknown upload error';
        return NextResponse.json(
          { error: `Failed to upload header image to Meta: ${errMsg}` },
          { status: 502 }
        );
      }
    }

    const result = await pool.query(
      `INSERT INTO campaigns (name, template_name, body_text, image_media_id)
       VALUES ($1, $2, $3, $4) RETURNING id, name, template_name, body_text, image_media_id, created_at`,
      [name, templateName, bodyText, mediaId]
    );

    return NextResponse.json(result.rows[0], { status: 201 });
  } catch (error: unknown) {
    console.error('Failed to create campaign:', error);
    const errMsg = error instanceof Error ? error.message : 'Unknown database error';
    return NextResponse.json({ error: errMsg }, { status: 500 });
  }
}
