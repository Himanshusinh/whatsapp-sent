import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';

// GET: Fetch all contacts
export async function GET() {
  try {
    const result = await pool.query(
      'SELECT id, name, phone_number, opted_in, created_at FROM contacts ORDER BY name ASC'
    );
    return NextResponse.json(result.rows);
  } catch (error: unknown) {
    console.error('Failed to fetch contacts:', error);
    const errMsg = error instanceof Error ? error.message : 'Unknown database error';
    return NextResponse.json({ error: errMsg }, { status: 500 });
  }
}

// POST: Add a single contact
export async function POST(req: NextRequest) {
  try {
    const { name, phone_number, opted_in } = await req.json();

    if (!name || !phone_number) {
      return NextResponse.json(
        { error: 'Name and phone number are required.' },
        { status: 400 }
      );
    }

    // Clean phone number (keep only digits and make sure it has country code, e.g. 91XXXXXXXXXX)
    const cleanPhone = phone_number.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      return NextResponse.json(
        { error: 'Invalid phone number format. Must contain at least 10 digits (including country code).' },
        { status: 400 }
      );
    }

    const optedInVal = opted_in !== undefined ? opted_in : true;

    const result = await pool.query(
      `INSERT INTO contacts (name, phone_number, opted_in)
       VALUES ($1, $2, $3)
       ON CONFLICT (phone_number) 
       DO UPDATE SET name = EXCLUDED.name, opted_in = EXCLUDED.opted_in
       RETURNING id, name, phone_number, opted_in`,
      [name, cleanPhone, optedInVal]
    );

    return NextResponse.json(result.rows[0], { status: 201 });
  } catch (error: unknown) {
    console.error('Failed to save contact:', error);
    const errMsg = error instanceof Error ? error.message : 'Unknown database error';
    return NextResponse.json({ error: errMsg }, { status: 500 });
  }
}
