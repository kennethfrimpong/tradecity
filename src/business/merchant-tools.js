import {api,busy,clear,field,h,signInBrand} from './kit.js';

export async function applicationForm(app,session,signOut,reload){
  const {open,latest}=await api('/applications/mine');
  const panel=h('section.signin.board.stack',signInBrand());
  clear(app,panel);
  if(latest?.status==='new'){
    panel.append(h('h1','Application received'),h('p',latest.name+' is under review. Check back here to see the decision.'),
      h('button.secondary',{onclick:reload},'Check status'));
  }else if(open){
    const name=h('input',{type:'text',required:true,maxLength:120,autocomplete:'organization'});
    const category=h('input',{type:'text',required:true,maxLength:60,placeholder:'Skincare, food, clothing…'});
    const location=h('input',{type:'text',required:true,maxLength:200,placeholder:'City and country'});
    const about=h('textarea',{required:true,maxLength:1000,rows:4,placeholder:'Products, delivery area and fulfilment options'});
    const submit=h('button.primary',{type:'submit'},'Submit for review');
    const error=h('p.application-error',{role:'alert'});
    panel.append(h('h1','Open a store'),h('p',latest?.status==='rejected'?'Your last application was declined. You can submit a revised application.':
      'Approval gives this account a private store draft. Add products and arrange payouts before publishing.'),
      h('form.stack',{onsubmit:e=>{
        e.preventDefault();
        busy(submit,async()=>{
          await api('/applications',{method:'POST',body:{businessName:name.value,category:category.value,
            location:location.value,about:about.value,contactPhone:session.user.phone,contactEmail:session.user.email}});
          await reload();
        }).catch(e=>{error.textContent=e.message;});
      }},field('Business name',name),field('Category',category),field('Based in',location),field('What do you sell?',about),submit,error));
  }else panel.append(h('h1','Applications are closed'));
  panel.append(h('button.secondary',{onclick:signOut},'Sign out'));
}

export async function merchantReport(target,vendorId,canBook){
  const report=h('section.merchant-report'),controls=h('div.segmented',{'aria-label':'Reporting period'});
  const bookings=h('div');
  const promote=h('button.secondary',{type:'button','aria-expanded':'false',onclick:()=>busy(promote,async()=>{
    if(promote.getAttribute('aria-expanded')==='true'){
      clear(bookings);promote.textContent='Advertise in the city';promote.setAttribute('aria-expanded','false');return;
    }
    await (await import('./campaigns.js')).campaigns(bookings,vendorId);
    promote.setAttribute('aria-expanded','true');promote.textContent='Close advertising';
  }).catch(()=>{})},'Advertise in the city');
  clear(target,h('h2','Store activity'),canBook?promote:null,bookings,controls,report);
  let version=0;
  async function show(days){
    const id=++version;
    for(const b of controls.children)b.setAttribute('aria-pressed',String(Number(b.value)===days));
    report.setAttribute('aria-busy','true');
    try{
      const {traffic:t,orders:o,products=[],preview}=await api('/vendor/'+vendorId+'/insights?days='+days);
      if(id!==version)return;
      const rows=[['Visited store',t.visits],['Opened counter',t.opened],['Added to basket',t.baskets],['Started checkout',t.checkouts]];
      const peak=Math.max(1,...rows.map(([,n])=>n));
      const fact=(label,n)=>h('div',h('span',label),h('b',n.toLocaleString()));
      clear(report,h('article.board.stack',h('h3','Shopper activity'),
        t.opened?fact('Counter to checkout',Math.round(100*t.opened_to_checkout/t.opened)+'%'):null,
        rows.map(([label,n])=>h('div.merchant-step',fact(label,n),h('progress',{value:n,max:peak,'aria-label':label}))),
        h('small.muted','Each step counts once per browser session. Shoppers can skip steps.')),
        h('article.board.stack',h('h3',preview?'Test orders':'Order outcomes'),
          o.created?fact('Orders paid',Math.round(100*o.paid/o.created)+'%'):null,
          fact('Created',o.created),fact('Paid, including refunds',o.paid),fact('Awaiting fulfilment',o.outstanding),
          fact('Completed',o.completed),fact('Refunded',o.refunded),
          h('small.muted','Current status of orders created over the last '+days+' UTC days. One visit can produce several orders.')),
        products.length?h('article.board.stack.merchant-products',
          h('h3','Product activity'),
          h('table',h('thead',h('tr',['Item','Views','Adds','Units'].map(label=>h('th',{scope:'col'},label)))),
            h('tbody',products.map(p=>h('tr',h('th',{scope:'row'},p.name),[p.views,p.baskets,p.units].map(n=>h('td',n.toLocaleString())))))),
          h('small.muted','Up to ten items, ranked by units in completed orders. Views and adds count once per item per session.')):null);
    }catch(e){if(id===version)clear(report,h('p',{role:'alert'},e.message));}
    finally{if(id===version)report.removeAttribute('aria-busy');}
  }
  for(const days of [7,30,90])controls.append(h('button',{value:String(days),onclick:()=>show(days)},days+' days'));
  await show(7);
}
