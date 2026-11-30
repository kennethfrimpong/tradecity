// The database: real Postgres when DATABASE_URL is set (onerun), otherwise an embedded PGlite
// served over a local socket, so development and tests need nothing installed. Either way the
// rest of the code talks to it through the same `postgres` client.
//
// Ids and amounts are `integer` (amounts in pesewas), so they come back as plain numbers.
// Aggregates (sum, count) are bigint in Postgres: cast them with ::int in the query.
import postgres from 'postgres';

export type Sql = postgres.Sql<{}>;
export type Tx = postgres.TransactionSql<{}>;
export interface Database { sql: Sql; close(): Promise<void>; }

const options = { transform: { undefined: null }, onnotice: () => {} };

export async function openDatabase({ databaseUrl, dataDir = './data', memory = false }: { databaseUrl: string | null; dataDir?: string; memory?: boolean }): Promise<Database> {
  if (databaseUrl) {
    const sql: Sql = postgres(databaseUrl, { ...options, max: 10, idle_timeout: 30 });
    return { sql, close: () => sql.end({ timeout: 5 }) };
  }
  // PGlite is a single session: queries from several connections would interleave inside each
  // other's transactions, so there is exactly one connection.
  const { PGlite } = await import('@electric-sql/pglite');
  const { PGLiteSocketServer } = await import('@electric-sql/pglite-socket');
  const db = memory ? await PGlite.create() : await PGlite.create(`${dataDir}/pglite`);
  const server = new PGLiteSocketServer({ db, port: 0, host: '127.0.0.1', maxConnections: 1 });
  await server.start();
  const [host, port] = server.getServerConn().split(':');
  const sql: Sql = postgres({ host, port: Number(port), username: 'postgres', database: 'postgres', max: 1, ...options });
  return {
    sql,
    async close() { await sql.end({ timeout: 2 }); await server.stop(); await db.close(); },
  };
}
