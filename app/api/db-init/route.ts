import { NextResponse } from 'next/server';
import { initDb } from '@/lib/db';

export async function GET() {
  try {
    const result = await initDb();
    return NextResponse.json(result);
  } catch (error: unknown) {
    console.error('Database migration error:', error);
    const errMsg = error instanceof Error ? error.message : 'Unknown database error';
    return NextResponse.json(
      { success: false, error: errMsg },
      { status: 500 }
    );
  }
}

export async function POST() {
  return GET();
}
