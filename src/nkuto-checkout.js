import {paymentCheck} from './payment-check.js';
import {checkoutLayer} from './checkout-layer.js';
import {api,h,signInCard} from './business/kit.js';
import {wooMoney} from './woo-money.js';

const regions={AA:'Greater Accra',AH:'Ashanti',AF:'Ahafo',BO:'Bono',BE:'Bono East',CP:'Central',EP:'Eastern',
  NE:'North East',NP:'Northern',OT:'Oti',SV:'Savannah',UE:'Upper East',UW:'Upper West',TV:'Volta',WP:'Western',WN:'Western North'};
const methods={paystack:'Paystack · Mobile Money or card',cod:'Cash on delivery or pickup',bacs:'Bank or mobile money transfer',cheque:'Test order · no payment'};

const button=(label,onclick)=>h('button',{type:'button',onclick},label);
const pending=new WeakMap();
export function havenCheckout(panel,bag,back,complete,store){
  const {key,path,name,currency}=store;
  const money=value=>wooMoney(value,currency);
  const card=h('section.nh-sheet.nh-checkout');
  panel.replaceChildren(card);
  const notice=h('p',{role:'alert'});
  const render=(title,...content)=>{
    card.replaceChildren(h('div.nh-heading',h('small',name.toUpperCase()),button('Back',back)),
      h('h2',title),...content,notice);
    card.scrollTop=0;
    const heading=card.querySelector('h2');
    heading.tabIndex=-1;
    heading.focus({preventScroll:true});
  };
  let busy=false,prefillPhone;
  const verification=paymentCheck(()=>card.isConnected&&panel.contains(card),()=>{
    const request=pending.get(bag);
    if(request&&!busy)run(()=>place(request,true,true));
  });
  async function run(task){
    if(busy)return;
    busy=true;card.setAttribute('aria-busy','true');notice.textContent='';
    const controls=card.querySelectorAll('button:not(:disabled),input:enabled,select:enabled');
    controls.forEach(n=>n.disabled=true);
    const progress=setTimeout(()=>{notice.textContent='Checking with '+name+'…';},800);
    try{await task();}
    catch(e){notice.textContent=e.message;notice.scrollIntoView({block:'nearest'});}
    finally{clearTimeout(progress);if(notice.textContent==='Checking with '+name+'…')notice.textContent='';busy=false;card.removeAttribute('aria-busy');controls.forEach(n=>n.disabled=false);}
  }
  const field=(title,name,autocomplete,opts={})=>h('label',title,h('input',{required:true,name,autocomplete,maxLength:50,...opts}));
  async function details(sandbox,{email,id,phone:savedPhone}){
    const {markets}=store.loaded?await api('/shops/woo/'+store.slot+'/delivery',{signal:AbortSignal.timeout(10000)}):{};
    if(!card.isConnected)return;
    const {base,countries}=markets??{base:'GH',countries:{GH:{name:'Ghana',regions,state:'required',postcode:'optional'}}};
    const entries=Object.entries(countries).sort((a,b)=>a[1].name.localeCompare(b[1].name));
    const canCollect=!sandbox&&!!store.pickup;
    if(!entries.length&&!canCollect)return render('Delivery unavailable',button('Return to bag',back));
    const type=h('select',{name:'type'},entries.length?h('option',{value:'delivery'},'Delivery'):null,
      canCollect?h('option',{value:'pickup'},'Store pickup'):null);
    const country=h('select',{name:'country',autocomplete:'country',required:true},
      entries.map(([value,item])=>h('option',{value,selected:value===base},item.name)));
    const area=h('div.nh-address-fields');
    const phoneInput=field('Mobile number','phone','tel',{type:'tel',value:savedPhone||'',maxLength:24});
    const location=h('fieldset',h('label','Country or region',country),area,
      field('Town or city','city','address-level2',{maxLength:80}),field('Street address','address','street-address',{maxLength:180}));
    const pickup=h('p',{hidden:true},store.pickup);
    function destinationFields(){
      const code=country.value,place=countries[code];
      const gh=(type.value==='pickup'?base:code)==='GH';
      phoneInput.querySelector('input').placeholder=gh?'024 123 4567':'Include country code, e.g. +44…';
      if(!place)return;
      const states=Object.entries(place.regions);
      const label=code==='GH'?'Region':code==='US'?'State':'State or province';
      const required=place.state==='required';
      const control=states.length?h('select',{name:'region',autocomplete:'address-level1',required},
        code==='GH'?null:h('option',{value:''},required?'Select '+label.toLowerCase():'—'),
        states.map(([value,text])=>h('option',{value,selected:code==='GH'&&value==='AA'},text))):
        h('input',{name:'region',autocomplete:'address-level1',required,maxLength:80});
      area.replaceChildren();
      if(place.state!=='hidden')area.append(h('label',label+(required?'':' (optional)'),control));
      if(place.postcode!=='hidden'){
        const postal=code==='US'?'ZIP code':'Postal code';
        area.append(field(postal+(place.postcode==='required'?'':' (optional)'),'postcode','postal-code',
          {required:place.postcode==='required',maxLength:24}));
      }
    }
    country.onchange=destinationFields;
    type.onchange=()=>{location.hidden=location.disabled=type.value==='pickup';pickup.hidden=!location.hidden;destinationFields();};
    type.onchange();
    const lines=bag.lines().map(({id,qty})=>({sku:id,qty}));
    const form=h('form',{onsubmit:e=>{
      e.preventDefault();
      const data=Object.fromEntries(new FormData(form));
      const phone=data.phone.replace(/[ ()-]/g,'');
      const local=(data.type==='pickup'?base:data.country)==='GH';
      if(!/^\+[1-9]\d{6,14}$/.test(phone)&&!(local&&/^0[235]\d{8}$/.test(phone))){
        notice.textContent=local?'Enter a Ghana mobile number or include your country calling code.':'Include your country calling code, beginning with +.';
        form.elements.namedItem('phone').focus();
        return;
      }
      const destination=data.type==='pickup'?{type:'pickup'}:{type:'delivery',region:data.region||undefined,
        ...(markets?{country:data.country,postcode:data.postcode?.trim()||undefined}:{}),city:data.city,address:data.address};
      run(async()=>{
        const quote=await api(path+'/quote',{method:'POST',body:{lines,destination}});
        if(!card.isConnected)return;
        if(quote.currency!==currency)throw new Error('The store currency changed. Reopen the collection.');
        const order={lines,destination,currency,account:id,first:data.first,last:data.last,phone,
          attempt:crypto.randomUUID(),quote:quote.quote,total:quote.total,rate:quote.rate};
        review(order,quote);
      });
    }},h('label','How would you like your order?',type),location,pickup,
    h('div.nh-names',field('First name','first','given-name'),field('Last name','last','family-name')),
    phoneInput,
    h('small','Receipt to '+email+'. '+name+' receives your contact and fulfilment details.'),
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
        pay.value==='paystack'?'Pay '+name+' securely in Paystack. Available methods appear at payment.':
        pay.value==='bacs'?name+' will email transfer instructions. Your order waits for payment.':
          pickupOrder?'Pay '+name+' at collection.':'Pay when your order arrives.';};
      const submit=h('button.nh-yes',{type:'button',onclick:()=>{
        const request={...order,method:pay.value};
        remember(request);
        run(()=>place(request));
      }},sandbox?'Submit test order':'Place order · '+money(q.total));
      pay.onchange();
      render('Review order',
        h('p',order.destination.type==='pickup'?pickup.textContent:[order.destination.address,order.destination.city,countries[country.value].regions[order.destination.region]||order.destination.region,order.destination.postcode,countries[country.value].name].filter(Boolean).join(', ')),
        ...q.items.map((item,i)=>h('div.nh-summary',item.qty+' × '+bag.lines()[i].product.name+(item.eta?' · Backorder · '+item.eta:''),h('b',money(item.price*item.qty)))),
        h('div.nh-summary',order.destination.type==='pickup'?'Pickup':q.service||'Delivery',h('b',money(q.shipping))),
        q.serviceFee?h('div.nh-summary','Tax and fees',h('b',money(q.serviceFee))):null,
        h('div.nh-spec','Order total',h('strong',money(q.total))),
        h('label','Payment',pay),hint,
        submit,button('Edit details',edit));
    }
    edit();
  }
  function remember(request){
    pending.set(bag,request);
    try{sessionStorage.setItem(key+request.account,request.attempt);}catch{}
  }
  function forget(request){
    pending.delete(bag);
    try{sessionStorage.removeItem(key+request.account);}catch{}
  }
  async function place(request,check=false,confirming=false){
    verification.stop();
    let receipt;
    try{
      receipt=await api(check?path+'/status':path+'/order',{method:'POST',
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
      const verify=(approved=false)=>{
        if(!card.isConnected||!card.contains(open))return;
        if(approved===true){
          pending.set(bag,request);
          open.disabled=true;
          notice.textContent='Checking your payment with '+name+'…';
          if(busy){verification.next();return;}
        }
        run(()=>place(request,true,approved===true));
      };
      const open=h('button.nh-yes',{type:'button',onclick:()=>run(pay)},'Open Paystack');
      const pay=async()=>{
        if(!card.isConnected)return;
        const result=await checkoutLayer(receipt.accessCode,card.closest('dialog'));
        if(!card.isConnected)return;
        if(result==='error')notice.textContent='Couldn’t open Paystack. Check your connection and try again.';
        else setTimeout(()=>verify(result==='approved'),0);
      };
      render('Payment pending',h('div.nh-spec','Order #'+receipt.order,h('strong',money(receipt.total))),
        h('p','Already approved a payment? Check the status before trying again.'),
        open,button('Check payment status',()=>verify(confirming)));
      if(confirming){
        open.hidden=true;
        notice.textContent=verification.next()?'Waiting for confirmation from '+name+'…':'Still pending. Check again later. Please don’t pay twice.';
      }
      if(!check)await pay();
      return;
    }
    forget(request);
    for(const line of request.lines??[])bag.change(line.sku,-line.qty);
    complete();
    render(receipt.method==='paystack'?'Payment confirmed':'Order received',
      h('div.nh-spec','Order #'+receipt.order,h('strong',money(receipt.total))),
      h('p',receipt.method==='cheque'?'Test order only. No payment or shipment.':receipt.method==='bacs'?
        'Awaiting payment. Check your email for transfer instructions from '+name+'.':
        receipt.method==='paystack'?'Payment confirmed for '+name+'. Check your email for order updates.':
        request.destination?.type==='pickup'?'Pay when you collect your order.':'Pay '+name+' on delivery or collection.'),
      button('Done',back));
  }
  function retry(request){
    render('Check your order',h('p','Check the original order before placing another.'),
      button('Check original order',()=>run(()=>place(request,true))));
  }
  async function start(){
    const [state,session]=await Promise.all([api(path+'/availability'),api('/auth/me')]);
    if(!card.isConnected)return;
    if(!state.available||(state.sandbox&&import.meta.env.PROD))return render('Checkout paused',h('p','Your items are still in your bag. Please try again later.'));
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
    try{attempt=sessionStorage.getItem(key+session.user.id);}catch{}
    if(attempt){const request={account:session.user.id,attempt};pending.set(bag,request);return retry(request);}
    if(!bag.count())return render('Your bag is empty',button('Back to store',back));
    await details(state.sandbox,session.user);
  }
  async function connect(){
    render('Checking availability…');
    try{await start();}
    catch(error){render('Connection interrupted',button('Try again',()=>run(connect)));throw error;}
  }
  run(connect);
}
