import {test} from 'node:test';
import assert from 'node:assert/strict';
import {accraBrands, nkutoHaven, waakyeWura, sipsAndMunchies} from '../src/accra-brand-catalog.js';
import {nkutoPrice, shelfPrice} from '../src/merchant-prices.js';
import {money} from '../src/menu.js';

test('Ghanaian merchants quote in GHS even when shipping worldwide',()=>{
  assert.equal(nkutoHaven.serviceArea.scope,'global');
  for(const merchant of [nkutoHaven,waakyeWura,sipsAndMunchies])assert.equal(merchant.currency,'GHS');
  const jar=nkutoHaven.catalog.find(item=>item.id==='big-jar-500g');
  assert.equal(nkutoPrice(jar.price),'GHS 130.00');
  assert.equal(shelfPrice({id:'skin-gourmet'},jar.price),nkutoPrice(jar.price));
  const pack=waakyeWura.catalog.find(item=>item.name==='Waakye Silver Pack');
  assert.equal(shelfPrice({id:'ama'},pack.price),'GHS 36.00');
  assert.equal(money(pack.price),'GHS 36.00');
  const sips={id:'sips-munchies'};
  assert.equal(shelfPrice(sips,accraBrands[sips.id].catalog[0].price),'Price coming soon');
  assert.equal(shelfPrice(sips,12.25),'GHS 12.25');
  assert.equal(shelfPrice({...sips,real:{currency:'EUR'}},12.25),'EUR 12.25');
});
