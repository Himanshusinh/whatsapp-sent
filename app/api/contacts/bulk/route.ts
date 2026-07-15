import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export async function POST(req: NextRequest) {
  try {
    const { contacts } = await req.json();

    if (!Array.isArray(contacts) || contacts.length === 0) {
      return NextResponse.json(
        { error: 'Invalid payload. "contacts" must be a non-empty array.' },
        { status: 400 }
      );
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const inserted = [];
      for (const contact of contacts) {
        const { name, phone_number } = contact;
        if (!name || !phone_number) continue;

        // Clean phone number (keep only digits)
        const cleanPhone = phone_number.replace(/\D/g, '');
        if (cleanPhone.length < 10) continue;

        const result = await client.query(
          `INSERT INTO contacts (name, phone_number, opted_in)
           VALUES ($1, $2, true)
           ON CONFLICT (phone_number) 
           DO UPDATE SET name = EXCLUDED.name
           RETURNING id, name, phone_number, opted_in`,
          [name, cleanPhone]
        );
        inserted.push(result.rows[0]);
      }

      await client.query('COMMIT');
      return NextResponse.json({ success: true, count: inserted.length, contacts: inserted });
    } catch (err: unknown) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (error: unknown) {
    console.error('Failed bulk importing contacts:', error);
    const errMsg = error instanceof Error ? error.message : 'Unknown database error';
    return NextResponse.json({ error: errMsg }, { status: 500 });
  }
}
