import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseUsd,usd} from '../src/lib/usd.ts';
import {merchantPrice,forInput,shopPrice,toPesewas} from '../src/lib/merchant-money.ts';
import {paystackClient} from '../src/paystack/client.ts';

test('the seller currency is distinct from the platform currency',()=>{
  assert.equal(usd(3900),'$39.00');
  assert.equal(shopPrice(3900),'GHS 39.00');
  assert.equal(merchantPrice(130,'GHS'),'GHS 130.00');
  assert.equal(merchantPrice(130,'USD'),'USD 130.00');
  assert.equal(merchantPrice(130,'JPY'),'JPY 130');
  assert.equal(merchantPrice(1.125,'KWD'),'KWD 1.125');
  assert.equal(shopPrice(1),'GHS 0.01');
  assert.equal(shopPrice(null),'—');
  assert.equal(shopPrice(-3300),'-GHS 33.00');
});
test('GHS merchant amounts round-trip without exchange rates and reject USD',()=>{
  for(let n=0;n<25000;n++)assert.equal(toPesewas(forInput(n)),n);
  assert.equal(toPesewas('GHS 1,200.50'),120050);
  assert.equal(toPesewas('₵50'),5000);
  assert.equal(toPesewas('USD 33.00'),null);
  assert.equal(toPesewas('$10'),null);
  assert.equal(parseUsd('USD 1,200.50'),120050);
  assert.equal(parseUsd('$0.10'),10);
  for (const invalid of ['1,2','1.123','1e2','₵50','GHS 50','-1','']) assert.equal(parseUsd(invalid),null);
});
test('a simulated USD charge cannot be sent to the live Ghana payment endpoint', async()=>{
  const client=paystackClient('https://api.paystack.co')('fixture');
  await assert.rejects(client.initialize({amount:150,currency:'USD',email:'test@example.test',reference:'test'}),/stand-in/);
});
