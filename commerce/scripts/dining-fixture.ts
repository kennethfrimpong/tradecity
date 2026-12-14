import type { Tx } from '../src/db.ts';

// Explicitly installed by the isolated preview seed and in-memory demo only.
export async function diningFixture(tx: Tx, ownerId: number) {
  const [dining] = await tx`insert into vendors (slug, business_name, display_name, category, slot_id, status, commission_bps)
    values ('wura-preview', 'Test kitchen', 'Waakye Wura', 'Waakye & rice meals', 'ama', 'live', 500)
    on conflict do nothing returning id`;
  if (dining) {
    await tx`insert into vendor_members (vendor_id, user_id) values (${dining.id}, ${ownerId})`;
    await tx`insert into store_settings (vendor_id, pickup_address, pickup_enabled, delivery_enabled, accepting_orders)
      values (${dining.id}, 'Example kitchen · Accra', true, true, true)`;
    await tx`update store_settings set service_area='{"scope":"city","name":"Accra"}'::jsonb where vendor_id=${dining.id}`;
    await tx`insert into delivery_zones (vendor_id, name, fee_pesewas, eta) values
      (${dining.id}, 'Osu · Accra', 700, '20–30 min'),
      (${dining.id}, 'East Legon · Accra', 1500, '35–45 min')`;
    await tx`insert into products (vendor_id, name, unit, price_pesewas) values
      (${dining.id}, 'Waakye Silver Pack', 'Wele, egg, gari & spaghetti', 3600),
      (${dining.id}, 'Waakye Gold Pack', 'Egg, spaghetti, gari & vegetables', 7000),
      (${dining.id}, 'Waakye Diamond Pack', 'Sausage, wele, egg, spaghetti, gari & vegetables', 9000),
      (${dining.id}, 'Waakye Platinum Pack', 'Sausage, egg, wele, plantain, spaghetti, gari & vegetables', 11500),
      (${dining.id}, 'Jollof With Grilled Chicken', 'Chilli sauce & salad', 7000),
      (${dining.id}, 'Plain Rice Bossu Pack', 'Tomato sauce, spaghetti, egg, turkey & vegetables', 7300),
      (${dining.id}, 'Plain Rice Premium Pack', 'Cowfoot, chicken, sausage, plantain, vegetables, gari & spaghetti', 8800),
      (${dining.id}, 'Fried Rice With Grilled Chicken', 'Chilli sauce & salad', 7000),
      (${dining.id}, 'Water', 'Bottle', 800)`;
  }
}
