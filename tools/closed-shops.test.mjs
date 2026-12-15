import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {openingSoon} from '../src/accra-brand-catalog.js';


test('closed shops cannot be shopped from satellite counters and old links arrive outside',async t=>{
  const vite=await createServer({configFile:false,logLevel:'silent',server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}});
  t.after(()=>vite.close());
  const {currentShop}=await vite.ssrLoadModule('/src/district.js');
  const {shopArrivals}=await vite.ssrLoadModule('/src/shop-arrivals.js');
  assert.equal(openingSoon('ama'),true);
  assert.equal(openingSoon('sips-munchies'),true);
  for(const [x,z] of [[58,320],[108,320],[-21.5,87.4],[-9,30.35]])assert.ok(!currentShop(x,z));
  assert.equal(currentShop(94,320)?.id,'skin-gourmet');
  assert.equal(currentShop(-21.5,82)?.id,'skin-gourmet');
  assert.ok(shopArrivals.find(s=>s.id==='shop-ama').z>2.9);
  assert.ok(shopArrivals.find(s=>s.id==='shop-sips-munchies').x> -6.8);
});
