// Operator only. No write to WooCommerce. Safe to run repeatedly.
import {openDatabase} from '../src/db.ts';
import {loadConfig} from '../src/config.ts';
import {refreshShop} from '../src/woo.ts';
import type {Deps} from '../src/app.ts';
import assert from 'node:assert/strict';

const config=loadConfig();
assert(config.nkuto?.privateOrigin&&!config.nkuto.sandbox&&config.databaseUrl);
const db=await openDatabase(config);
const {sql}=db,slot='skin-gourmet';
const action=process.argv[2];
try{
  if(action==='rollback'){
    await sql`update woo_connections set published=false where slot=${slot} and bridge`;
    console.log('Original checkout selected');
  }else{
    assert(['stage','publish'].includes(action));
    if(action==='stage')await sql`insert into woo_connections(slot,name,host,bridge,pickup)
      values(${slot},'Nkuto Haven','nkutohaven.com',true,'No. 22, 2nd Lafa Street, Awoshie, Accra · Daily, 6–8 pm')
      on conflict(slot) do nothing`;
    const [row]=await sql`select * from woo_connections where slot=${slot} and bridge`;
    assert(row);
    const deps={sql,config,now:()=>new Date()} as Deps;
    assert(await refreshShop(deps,slot),'Check connector and catalog before publishing');
    const [snapshot]=await sql`select synced,catalog from woo_connections where slot=${slot} and bridge`;
    const {products,currency}=snapshot.catalog;
    assert.equal(currency,'GHS');
    const expected:Record<string,number>={
      'big-jar-500g':13000,'nkuto-balance-350g':10000,'nkuto-glo-350g':10000,'nkuto-tea-tree-and-honey-350g':10000,
      'nkuto-haven-sweet-almond-vitamin-e':10000,'nkuto-haven-oil-blends':10000,'nkuto-haven-luxe-shimmer':10000,
      'nkuto-haven-lip-therapy-set':4500,'nkuto-haven-mini-box':20000,'nkuto-haven-box':32000};
    assert.equal(products.length,10);
    for(const p of products){
      assert.equal(p.price,expected[p.sku]);
      assert.equal(p.state==='out',/box$|therapy-set$/.test(p.sku));
      console.log(p.sku,p.price,p.state,p.images.length);
    }
    if(action==='publish'){
      const result=await sql`update woo_connections set published=true where slot=${slot} and bridge
        and catalog=${sql.json(snapshot.catalog)}::jsonb`;
      assert.equal(result.count,1);
      console.log('Published verified collection');
    }else console.log('Staged and verified');
  }
}finally{await db.close();}
