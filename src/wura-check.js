import {merchantActivity} from './merchant-activity.js';
import {shopAction} from './city-visit.js';
import {h,shopPrice} from './business/kit.js';
import {feature} from './platform-features.js';
import {progress} from './progress.js';
import {menu,water,checkFor} from './wura-tables.js';

const btn=(label,onclick,kind='')=>h('button'+kind,{type:'button',onclick},label);
const line=(title,price)=>h('div.ww-line',h('span',title),h('b',price));
const money=n=>shopPrice(Math.round(n*100));

// A play plate is priced from the city catalogue. Pickup and delivery use only
// the merchant's currently published product IDs and integer prices.
export function personalCheck({table,store,checkout,restore,atTable,changeMode,close}){
  if(store?.preview && import.meta.env.PROD)store=null;
  let item,drink=false;
  const draft=new Map(restore?.map(({productId,qty})=>[productId,qty]));
  const area=h('div.ww-check'),summary=h('div.ww-bill'),amount=h('p.wura-note',{role:'status'});
  const bar=h('div.ww-mode');
  const seat=btn('Dine in-game',()=>changeMode(true)),order=btn('Order in real life',()=>changeMode(false));
  seat.append(h('span','Play money'));
  order.append(h('span',!store?'Offline':store.preview?'Test · No charge':'Pickup & delivery'));
  if(table)bar.append(seat);
  bar.append(order);
  function review(){
    const bill=checkFor(item,drink);
    if(!bill)return;
    const ok=progress.canAfford(bill.total);
    const pay=btn('Pay '+money(bill.total)+' · Play money',()=>{
      pay.disabled=true;
      if(!table.pay(item,drink)){
        amount.textContent='Your order could not be placed. Please check your balance and connection.';
        pay.disabled=false;
      }else pay.textContent='Sending to kitchen…';
    },'.wura-order');
    pay.disabled=!ok;
    amount.textContent=ok?'Your wallet · '+money(progress.wallet)+' in play money. No real charge.':'Not enough play money. Try a smaller plate.';
    summary.replaceChildren(h('small','TABLE '+table.number+'  /  YOUR CHECK'),
      ...bill.lines.map(p=>line(p.name,money(p.price))),line('Total',money(bill.total)),amount,
      h('div.ww-row',btn('Edit',draw),pay));
    pay.focus();summary.scrollIntoView({block:'nearest'});
  }
  function draw(){
    const dine=atTable();
    seat.setAttribute('aria-pressed',String(dine));order.setAttribute('aria-pressed',String(!dine));
    area.replaceChildren(summary);
    if(dine){
      const check=table.check;
      if(!table.canOrder){
        summary.replaceChildren(h('small','TABLE '+table.number+'  /  PAID WITH PLAY MONEY'),
          ...(check?.lines??[]).map(p=>line(p.name,money(p.price))),btn('Back to table',close,'.wura-order'));
        if(check)summary.lastElementChild.before(line('Your total',money(check.total)));
        return;
      }
      const bill=checkFor(item,drink);
      const add=btn(drink?'✓ Water  ·  '+money(menu[water].price):'+ Add water  ·  '+money(menu[water].price),()=>{drink=!drink;draw();});
      add.setAttribute('aria-pressed',String(drink));
      summary.replaceChildren();
      if(check)summary.append(line('Last check · Paid',money(check.total)));
      if(bill){
        if(item!==water)summary.append(add);
        summary.append(btn('Review my check  ·  '+money(bill.total),review,'.wura-order'),
          h('p.wura-note','Only your play wallet is used. Your guest orders separately.'));
      }else summary.append(h('p.wura-note','Choose a fixed-price pack to dine at the table.'));
      return;
    }
    if(!store){
      summary.replaceChildren(h('p.wura-note','The kitchen is offline for pickup and delivery. '+(table?'Table service is available with play money.':'Sit at a table for in-game service.')));
      return;
    }
    const product=store.products[item],qty=draft.get(product.id)||0;
    const change=n=>{
      if(n>0)merchantActivity(store,'basket_add',product.id);
      if(n>0)shopAction(store.preview?'wura-demo-bag':'wura-bag');
      const count=(draft.get(product.id)||0)+n;
      if(count>0)draft.set(product.id,count);else draft.delete(product.id);
      draw();
    };
    const less=btn('−',()=>change(-1)),more=btn(qty?'+':'Add to my order',()=>change(1));
    less.ariaLabel='Remove one';more.ariaLabel='Add one';less.disabled=!qty;
    more.disabled=qty>=Math.min(20,product.stock??20);
    const lines=store.products.filter(p=>draft.has(p.id));
    const total=lines.reduce((n,p)=>n+p.price*draft.get(p.id),0);
    const selection=()=>lines.map(p=>({productId:p.id,qty:draft.get(p.id)}));
    const go=btn((store.preview?'Test checkout':'Checkout')+'  ·  '+shopPrice(total),()=>{
      checkout(selection());
    },'.wura-order');
    const ready=store.open&&store.acceptingOrders&&feature('ordering').enabled&&
      (store.pickup.enabled||store.delivery.enabled&&store.delivery.zones.length);
    go.disabled=!lines.length||!ready;go.hidden=!lines.length;
    const treat=btn('Treat a friend',()=>checkout(lines.length?selection():[{productId:product.id,qty:1}],true),'.ww-gift');
    treat.disabled=!ready||(!lines.length&&product.stock===0);
    treat.append(h('span',lines.length?'Send this basket':'Send this item'));
    less.hidden=!qty;
    if(!qty)more.className='wura-add';
    summary.replaceChildren(h('div.ww-row',less,h('b',qty?qty+' in my order':product.stock===0?'Sold out':shopPrice(product.price)),more),
      ...lines.map(p=>line(draft.get(p.id)+' × '+p.name,shopPrice(p.price*draft.get(p.id)))),go,treat,
      h('p.wura-note',!ready?'The kitchen is not taking orders right now.':store.preview?'Test kitchen · No charge or actual delivery.':'Your own order · Check collection options and fees before payment.'));
  }
  return {area,bar,set(index){if(item!==index)drink=false;item=index;draw();}};
}
