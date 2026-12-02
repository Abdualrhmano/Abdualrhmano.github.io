import { readFileSync, readdirSync } from 'node:fs';
import pg from 'pg';

const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL is not set'); process.exit(1); }
const client = new pg.Client({ connectionString: url, ssl: url.includes('sslmode=require') ? { rejectUnauthorized: false } : undefined });
await client.connect();
await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz DEFAULT now())');
const files = readdirSync(new URL('../migrations', import.meta.url)).filter(f => f.endsWith('.sql')).sort();
for (const file of files) {
  const done = await client.query('SELECT 1 FROM schema_migrations WHERE name=$1', [file]);
  if (done.rowCount) { console.log('skip', file); continue; }
  const sql = readFileSync(new URL(`../migrations/${file}`, import.meta.url), 'utf8');
  try { await client.query(sql); } catch (e) { if (!String(e.message).includes('already exists')) throw e; }
  await client.query('INSERT INTO schema_migrations(name) VALUES($1) ON CONFLICT DO NOTHING', [file]);
  console.log('applied', file);
}
await client.end();
