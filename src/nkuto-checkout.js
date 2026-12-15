import {paystackPopup} from './real-shop.js';
import {api,h,signInCard} from './business/kit.js';
import {nkutoPrice} from './merchant-prices.js';

const regions={AA:'Greater Accra',AH:'Ashanti',AF:'Ahafo',BO:'Bono',BE:'Bono East',CP:'Central',EP:'Eastern',
  NE:'North East',NP:'Northern',OT:'Oti',SV:'Savannah',UE:'Upper East',UW:'Upper West',TV:'Volta',WP:'Western',WN:'Western North'};
const methods={paystack:'Paystack · Mobile Money or card',cod:'Cash on delivery or pickup',bacs:'Bank or mobile money transfer',cheque:'Test order · no payment'};
const money=value=>nkutoPrice(value/100);
const button=(label,onclick)=>h('button',{type:'button',onclick},label);
const pending=new WeakMap();
export function havenCheckout(panel,bag,back,complete){
  const card=h('section.nh-sheet.nh-checkout');
  panel.replaceChildren(card);
  const notice=h('p',{role:'alert'});
  const render=(title,...content)=>{
    card.replaceChildren(h('div.nh-heading',h('small','NKUTO HAVEN'),button('Back',back)),
      h('h2',title),...content,notice);
    card.scrollTop=0;
    const heading=card.querySelector('h2');
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
  };
  let busy=false,prefillPhone;
  async function run(task){
    if(busy)return;
    busy=true;card.setAttribute('aria-busy','true');notice.textContent='';
    const controls=card.querySelectorAll('button:not(:disabled),input:enabled,select:enabled');
    controls.forEach(n=>n.disabled=true);
    const progress=setTimeout(()=>{notice.textContent='Checking with Nkuto Haven…';},800);
    try{await task();}
    catch(e){notice.textContent=e.message;notice.scrollIntoView({block:'nearest'});}
    finally{clearTimeout(progress);if(notice.textContent==='Checking with Nkuto Haven…')notice.textContent='';busy=false;card.removeAttribute('aria-busy');controls.forEach(n=>n.disabled=false);}
  }
  const field=(title,name,autocomplete,opts={})=>h('label',title,h('input',{required:true,name,autocomplete,maxLength:50,...opts}));
  function details(sandbox,{email,id,phone:savedPhone}){
    const type=h('select',{name:'type'},h('option',{value:'delivery'},'Delivery in Ghana'),
      sandbox?null:h('option',{value:'pickup'},'Pickup · Awoshie, Accra'));
    const location=h('fieldset',
      h('label','Region',h('select',{name:'region',autocomplete:'address-level1'},Object.entries(regions).map(([value,text])=>h('option',{value},text)))),
      field('Town or area','city','address-level2',{maxLength:80}),field('Street address or GhanaPost GPS','address','street-address',{maxLength:180}));
    const pickup=h('p',{hidden:true},'No. 22, 2nd Lafa Street, Awoshie, Accra · Daily, 6–8 pm');
    type.onchange=()=>{location.hidden=location.disabled=type.value==='pickup';pickup.hidden=!location.hidden;};
    const lines=bag.lines().map(({id,qty})=>({sku:id,qty}));
    const form=h('form',{onsubmit:e=>{
      e.preventDefault();
      const data=Object.fromEntries(new FormData(form));
      const phone=data.phone.replace(/[ ()-]/g,'');
      if(!/^(?:0|\+233)[235]\d{8}$/.test(phone)){
        notice.textContent='Enter a Ghana mobile number, for example 024 123 4567.';
        form.elements.namedItem('phone').focus();
        return;
      }
      const destination=data.type==='pickup'?{type:'pickup'}:{type:data.type,region:data.region,city:data.city,address:data.address};
      run(async()=>{
        const quote=await api('/nkuto/quote',{method:'POST',body:{lines,destination}});
        if(!card.isConnected)return;
        const order={lines,destination,account:id,first:data.first,last:data.last,phone,
          attempt:crypto.randomUUID(),quote:quote.quote,total:quote.total,rate:quote.rate};
        review(order,quote);
      });
    }},h('label','How would you like your order?',type),location,pickup,
    h('div.nh-names',field('First name','first','given-name'),field('Last name','last','family-name')),
    field('Mobile number','phone','tel',{type:'tel',value:savedPhone||'',placeholder:'024 123 4567',maxLength:20}),
    h('small','Receipt to '+email+'. Nkuto Haven receives your contact and fulfilment details.'),
    h('button.nh-yes',{type:'submit'},'Review order'));
    function edit(){render(sandbox?'Test checkout':'Checkout',form);}
    function review(order,q){
      const pickupOrder=order.destination.type==='pickup';
      const pay=h('select',q.methods.map(value=>h('option',{value},value==='cod'?
        (pickupOrder?'Cash on pickup':'Cash on delivery'):methods[value])));
      const hint=h('small');
      pay.onchange=()=>{
        submit.textContent=sandbox?'Submit test order':(pay.value==='paystack'?'Pay ':'Place order · ')+money(q.total);
        hint.textContent=sandbox?'Sandbox only. No real payment or shipment.':
        pay.value==='paystack'?'Pay Nkuto Haven securely in Paystack. Available methods appear at payment.':
        pay.value==='bacs'?'Nkuto Haven will email transfer instructions. Your order waits for payment.':
          pickupOrder?'Pay Nkuto Haven at collection.':'Pay when your order arrives.';};
      const submit=h('button.nh-yes',{type:'button',onclick:()=>{
        const request={...order,method:pay.value};
        remember(request);
        run(()=>place(request));
      }},sandbox?'Submit test order':'Place order · '+money(q.total));
      pay.onchange();
      render('Review order',
        h('p',order.destination.type==='pickup'?pickup.textContent:[order.destination.address,order.destination.city,regions[order.destination.region]].join(', ')),
        ...q.items.map((item,i)=>h('div.nh-summary',item.qty+' × '+bag.lines()[i].product.name,h('b',money(item.price*item.qty)))),
        h('div.nh-summary',order.destination.type==='pickup'?'Pickup':'Delivery',h('b',money(q.shipping))),
        q.serviceFee?h('div.nh-summary','Service fee',h('b',money(q.serviceFee))):null,
        h('div.nh-spec','Order total',h('strong',money(q.total))),
        h('label','Payment',pay),hint,
        submit,button('Edit details',edit));
    }
    edit();
  }
  function remember(request){
    pending.set(bag,request);
    try{sessionStorage.setItem('haven.payment.'+request.account,request.attempt);}catch{}
  }
  function forget(request){
    pending.delete(bag);
    try{sessionStorage.removeItem('haven.payment.'+request.account);}catch{}
  }
  async function place(request,check=false){
    let receipt;
    try{
      receipt=await api(check?'/nkuto/status':'/nkuto/order',{method:'POST',
        body:check?{attempt:request.attempt}:request});
    }catch(error){
      if(['changed','shipping','unavailable','invalid','account_changed','payment_unavailable','closed'].includes(error.code)){
        forget(request);
        render('Review needed',button('Return to bag',back));
      }else if(error.code==='missing'){
        render('Order not found',h('p','If you just submitted, wait a moment before checking again.'),
          button('Check again',()=>run(()=>place(request,true))),
          request.lines?button('Retry original order',()=>run(()=>place(request))):
            button('Return to bag',()=>{forget(request);back();}));
      }else retry(request);
      throw error;
    }
    if(receipt.state==='pending'){
      const verify=()=>{if(card.isConnected)run(()=>place(request,true));};
      const pay=async()=>{
        const popup=await paystackPopup();
        if(!card.isConnected)return;
        popup.resumeTransaction(receipt.accessCode,{onSuccess:verify,onCancel:verify,onError:verify});
      };
      render('Payment pending',h('div.nh-spec','Order #'+receipt.order,h('strong',money(receipt.total))),
        h('p','Already approved a payment? Check the status before trying again.'),
        h('button.nh-yes',{type:'button',onclick:()=>run(pay)},'Open Paystack'),
        button('Check payment status',verify));
      if(!check)await pay();
      return;
    }
    forget(request);
    for(const line of request.lines??[])bag.change(line.sku,-line.qty);
    complete();
    render(receipt.method==='paystack'?'Payment confirmed':'Order received',
      h('div.nh-spec','Order #'+receipt.order,h('strong',money(receipt.total))),
      h('p',receipt.method==='cheque'?'Test order only. No payment or shipment.':receipt.method==='bacs'?
        'Awaiting payment. Check your email for transfer instructions from Nkuto Haven.':
        receipt.method==='paystack'?'Nkuto Haven has received your payment. Check your email for order updates.':
        request.destination?.type==='pickup'?'Pay when you collect in Awoshie.':'Pay Nkuto Haven on delivery or collection.'),
      button('Done',back));
  }
  function retry(request){
    render('Check your order',h('p','Check the original order before placing another.'),
      button('Check original order',()=>run(()=>place(request,true))));
  }
  async function start(){
    const [state,session]=await Promise.all([api('/nkuto/availability'),api('/auth/me')]);
    if(!card.isConnected)return;
    if(!state.available)return render('Checkout paused',h('p','Your items are still in your bag. Please try again later.'));
    if(session.user?.phone&&!session.user.email){
      render('Receipt email required',h('p','Your phone account has no receipt email. Sign in with a verified email to check out. Your bag will stay here.'),
        button('Use email sign-in',()=>signIn(session.user.phone)));
      return;
    }
    function signIn(phone){
      const root=h('div');
      render('Your receipt',root);
      signInCard(root,{title:'Verify your email',intro:'Use this address for order updates.',compact:true,emailOnly:true,onSignedIn:()=>{prefillPhone=phone;run(start);}});
    }
    if(!session.user?.email||(session.preview&&session.user.email.endsWith('@example.test')))return signIn();
    if(prefillPhone&&!session.user.phone)session.user.phone=prefillPhone;
    const previous=pending.get(bag);
    if(previous?.account===session.user.id)return retry(previous);
    if(previous)pending.delete(bag);
    let attempt;
    try{attempt=sessionStorage.getItem('haven.payment.'+session.user.id);}catch{}
    if(attempt)return retry({account:session.user.id,attempt});
    if(!bag.count())return render('Your bag is empty',button('Back to store',back));
    details(state.sandbox,session.user);
  }
  async function connect(){
    render('Checking availability…');
    try{await start();}
    catch(error){render('Connection interrupted',button('Try again',()=>run(connect)));throw error;}
  }
  run(connect);
}
