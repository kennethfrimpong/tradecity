// Makes a phone number or email an admin (creating the account if needed).
//   npm run add-admin -- +233241234567
//   npm run add-admin -- you@example.com
import { parseAddress, userFor } from '../src/auth.ts';
import { loadConfig } from '../src/config.ts';
import { openDatabase } from '../src/db.ts';
import { migrate } from '../src/migrate.ts';

const input = process.argv[2];
if (!input) { console.error('Usage: npm run add-admin -- <Ghana phone number or email>'); process.exit(1); }
const config = loadConfig();
const db = await openDatabase(config);
await migrate(db.sql);
const user = await userFor(db.sql, parseAddress(input));
await db.sql`update users set is_admin = true where id = ${user.id}`;
console.log(`${user.phone ?? user.email} is now an admin (user ${user.id}). Sign in with a code to use the admin console.`);
await db.close();
