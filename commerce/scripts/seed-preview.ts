import { diningFixture } from './dining-fixture.ts';
import { PREVIEW_VENDOR_EMAIL, userFor } from '../src/auth.ts';
import { loadConfig } from '../src/config.ts';
import { openDatabase } from '../src/db.ts';

const config = loadConfig();
if (!config.preview || !config.databaseUrl) throw new Error('Use the isolated preview database');
const { sql, close } = await openDatabase(config);
try {
  await sql.begin(async tx => {
    const owner = await userFor(tx, { channel: 'email', email: PREVIEW_VENDOR_EMAIL });
    const [store] = await tx`
      insert into vendors (slug, business_name, display_name, tagline, category, slot_id, status, commission_bps)
      values ('market-preview', 'TradeCity Demo Store', 'Market Lane Demo Store', 'Sample orders', 'Produce', 'produce-mat', 'live', 500)
      on conflict (slug) do nothing returning id`;
    if (store) {
      await tx`insert into vendor_members (vendor_id, user_id) values (${store.id}, ${owner.id})`;
      await tx`insert into store_settings (vendor_id, pickup_address, delivery_enabled) values (${store.id}, 'Market Lane', true)`;
      await tx`insert into delivery_zones (vendor_id, name, fee_pesewas, eta) values (${store.id}, 'Mango Junction', 500, '20–30 minutes')`;
      await tx`insert into products (vendor_id, name, unit, price_pesewas) values
        (${store.id}, 'Garden eggs', 'Small bowl', 1250), (${store.id}, 'Tomatoes', 'One heap', 1500)`;
    }
    await diningFixture(tx, owner.id);
    await tx`insert into vendor_voice_desks (vendor_id, enabled)
      select id, true from vendors where slug = 'market-preview' on conflict do nothing`;
  });
  console.log('Preview store is ready');
} finally {
  await close();
}
