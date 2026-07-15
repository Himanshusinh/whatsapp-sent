import { Pool } from 'pg';

if (!process.env.DATABASE_URL) {
  throw new Error('Please define the DATABASE_URL environment variable inside .env.local');
}

// Create connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10, // maximum number of clients in the pool
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

export { pool };

/**
 * Runs DB Migrations to create tables and indexes if they do not exist.
 */
export async function initDb() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Create contacts table
    await client.query(`
      CREATE TABLE IF NOT EXISTS contacts (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        phone_number TEXT UNIQUE NOT NULL,
        opted_in BOOLEAN DEFAULT true,
        created_at TIMESTAMPTZ DEFAULT now()
      );
    `);

    // Create campaigns table
    await client.query(`
      CREATE TABLE IF NOT EXISTS campaigns (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        template_name TEXT NOT NULL,
        body_text TEXT,
        image_media_id TEXT,
        created_at TIMESTAMPTZ DEFAULT now()
      );
    `);

    // Create messages table
    await client.query(`
      CREATE TABLE IF NOT EXISTS messages (
        id SERIAL PRIMARY KEY,
        campaign_id INTEGER REFERENCES campaigns(id) ON DELETE CASCADE,
        contact_id INTEGER REFERENCES contacts(id) ON DELETE CASCADE,
        wa_message_id TEXT,
        status TEXT DEFAULT 'queued',
        error_message TEXT,
        sent_at TIMESTAMPTZ,
        updated_at TIMESTAMPTZ DEFAULT now()
      );
    `);

    // Create indexes for efficient querying
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_messages_wa_message_id ON messages(wa_message_id);
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_messages_campaign_id ON messages(campaign_id);
    `);
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_contacts_phone ON contacts(phone_number);
    `);

    await client.query('COMMIT');
    console.log('Database tables and indexes verified successfully.');
    return { success: true, message: 'Database initialized successfully.' };
  } catch (error: unknown) {
    await client.query('ROLLBACK');
    console.error('Failed to run database migrations:', error);
    throw error;
  } finally {
    client.release();
  }
}
