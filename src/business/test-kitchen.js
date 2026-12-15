import {api, h, clear, shopPrice, STATUS, busy, clock} from './kit.js';

const nextStep=o=>({
  paid:['Accept order','accepted'],
  accepted:o.fulfilment==='pickup'?['Ready for pickup','ready']:['Out for delivery','out_for_delivery'],
  ready:['Collected','completed'],out_for_delivery:['Delivered','completed']
})[o.status];

export async function kitchen(target,openOrder){
  const status=h('span',{role:'status'}),rail=h('div.kitchen-columns'),history=h('details',h('summary','Recent tickets'));
  const recent=h('div.kitchen-history');
  history.append(recent);
  clear(target,h('div.kitchen-banner',h('strong','Waakye Wura · Accra'),status),rail,history);
  let timer,latest=0,previous='';
  async function move(button,o,to){
    await busy(button,async()=>{
      await api('/admin/orders/'+o.code+'/status',{method:'POST',body:{to}});
      await refresh();
    }).catch(()=>{});
  }
  function card(o){
    const step=nextStep(o);
    return h('article.kitchen-ticket',
      h('div',h('b',o.code),h('time',clock(o.paidAt))),
      h('small',(o.treat?'Gift · ':'')+(o.fulfilment==='delivery'?'Delivery · '+o.zone:'Pickup')),
      h('ul',o.items.map(p=>h('li',h('b',p.qty+' × '),p.name))),
      o.note?h('p',o.note):null,
      h('p',o.address?o.address+' · ':null,o.phone),
      h('div',h('strong',shopPrice(o.total)),h('button.secondary',{onclick:()=>openOrder(o.code)},'Details')),
      step?h('button.primary',{onclick:e=>move(e.currentTarget,o,step[1])},step[0]):null);
  }
  async function refresh(){
    clearTimeout(timer);
    if(!target.isConnected)return;
    const version=++latest;
    try{
      const {orders}=await api('/admin/test-kitchen');
      if(!target.isConnected||version!==latest)return;
      status.textContent='Test payments only · Updated '+new Date().toLocaleTimeString();
      const signature=JSON.stringify(orders);
      if(signature===previous)return;
      previous=signature;
      const columns=[['New',['paid']],['Preparing',['accepted']],['Handoff',['ready','out_for_delivery']]];
      clear(rail,columns.map(([name,states])=>{
        const rows=orders.filter(o=>states.includes(o.status));
        return h('section',h('h2',name,h('span',rows.length)),rows.length?rows.map(card):h('p','No tickets'));
      }));
      const closed=orders.filter(o=>!nextStep(o)).reverse();
      clear(recent,closed.length?closed.map(o=>h('button.secondary',{onclick:()=>openOrder(o.code)},o.code+' · '+STATUS[o.status]+' · '+shopPrice(o.total))):h('p','No completed orders in the last 24 hours.'));
    }catch(err){status.textContent=err.message;}
    finally{if(target.isConnected&&version===latest)timer=setTimeout(refresh,5000);}
  }
  await refresh();
}
