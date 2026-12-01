// Applies migrations/*.sql in name order, each once, each in its own transaction.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Sql } from './db.ts';

const folder = fileURLToPath(new URL('../migrations/', import.meta.url));

export async function migrate(sql: Sql, log: (line: string) => void = () => {}): Promise<string[]> {
  await sql`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`;
  const done = new Set((await sql<{ name: string }[]>`select name from schema_migrations`).map(r => r.name));
  const applied: string[] = [];
  for (const name of readdirSync(folder).filter(f => !f.startsWith('.') && f.endsWith('.sql')).sort()) {
    if (done.has(name)) continue;
    const text = readFileSync(folder + name, 'utf8');
    await sql.begin(async tx => {
      await tx.unsafe(text);
      await tx`insert into schema_migrations (name) values (${name})`;
    });
    applied.push(name);
    log(`migrated ${name}`);
  }
  return applied;
}

// `npm run migrate`
if (import.meta.main) {
  const { loadConfig } = await import('./config.ts');
  const { openDatabase } = await import('./db.ts');
  const config = loadConfig();
  const db = await openDatabase(config);
  const applied = await migrate(db.sql, console.log);
  console.log(applied.length ? `${applied.length} migration(s) applied` : 'database is up to date');
  await db.close();
}
