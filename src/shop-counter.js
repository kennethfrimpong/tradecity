import {nicheView} from './niche-view.js';
import { shelfPrice } from './merchant-prices.js';
import {shopAction} from './city-visit.js';
import {collectionFor,refreshCollection} from './woo-collection.js';
import { displayPhoto } from './district.js';
import { playPrice as money } from '../commerce/src/lib/usd.ts';
import { progress } from './progress.js';
import { createRealCounter } from './real-shop.js';
import { accraBrands } from './accra-brand-catalog.js';
import {contactForm} from './business/launch.js';
import { clear, h } from './business/kit.js';
import { catalogImage, catalogThumbnail } from './accra-brand-media.js';
import { kioskShelf,kioskState,productGroup,warmKiosk } from './store-kiosk.js';
import { warmShopImages } from './store-photos.js';
import { applyShopIdentity, shopHeading, shopIdentity } from './shop-identity.js';
import { shopReachBadge, shopServiceArea } from './shop-reach.js';

function brandShelf(shop) {
  return {products:accraBrands[shop.id].catalog,group:p=>productGroup(p,shop.id),
    photo:product=>{
      const src=product.images?.[0]??product.photo;
      return src?catalogThumbnail(src):null;
    },
    price:p=>p.price,available:p=>p.price!==null&&!p.unavailable&&!p.sourceOnly};
}

export function createShopCounter(dialog,onClose,viewOrder,shopHelp,cue) {
  // Shops a real vendor has taken over sell for real money (src/real-shop.js).
  const real=createRealCounter(dialog,viewOrder,shopHelp,cue);
  dialog.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&dialog.classList.contains('nh-direct')){
      e.preventDefault();
      if(dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close();
    }
    if(e.key==='Escape'&&dialog.classList.contains('ww-direct')){e.preventDefault();dialog.close();}
  });
  const baskets=new Map();
  const flagship=collectionFor('skin-gourmet'),bag=flagship.bag;
  function openConnected(store){
    const token=++session;
    const collection=collectionFor(store.id);
    shop=store;view='woo';
    dialog.classList.add('store-kiosk','nh-direct');
    for(const sibling of dialog.parentElement.children){
      if(sibling===dialog||sibling.inert||sibling.tagName==='DIALOG')continue;
      sibling.inert=true;sibling.dataset.supperInert='';
    }
    const close=h('button',{type:'button',onclick:()=>dialog.close()},'Close');
    clear(dialog,h('p','Opening collection…'),close);
    dialog.show();
    Promise.all([import('./nkuto-showroom.js'),refreshCollection(collection)]).then(([{showroom}])=>{
      if(!dialog.open||token!==session)return;
      if(!collection.loaded)throw new Error();
      haven=showroom(dialog,collection.bag,storeFloor,cue,'catalog',collection);
    }).catch(()=>{if(dialog.open&&token===session)clear(dialog,h('p','Store temporarily unavailable.'),close);});
  }
  let haven,storeFloor,session=0;
  function endVisit(){
    session++;haven?.dispose();haven=null;
  }
  async function enterHaven(id){
    if(haven||shop?.id!=='skin-gourmet'||shop.real)return;
    const token=++session;
    try{
      const [{showroom}]=await Promise.all([import('./nkuto-showroom.js'),refreshCollection(flagship,storeFloor)]);
      if(!dialog.open||token!==session)return;
      haven=showroom(dialog,bag,storeFloor,cue,id,flagship);
    }catch(error){
      if(token!==session)return;
      console.error('Unable to open Nkuto Haven',error);
      endVisit();dialog.classList.remove('nh-open');
      if(dialog.open){brandCatalog();dialog.querySelector('.nh-enter')?.replaceWith(h('p','3D store unavailable. Browse the catalogue below.'));}
    }
  }
  async function openMenu(table,restore){
    const token=++session;
    dialog.replaceChildren(h('p','Opening the menu…'),closeButton());
    try{
      const {tastingMenu}=await import('./wura-menu.js');
      if(dialog.open&&token===session)haven=tastingMenu(dialog,practice,cue,{table,store:shop.real,restore,checkout(items,treat=false){
        if(token!==session||!shop.real)return;
        endVisit();view='real';
        real.open(shop,items,identity,()=>{
          real.close();view='brand';dialog.classList.add('store-kiosk');openMenu(table,items);
        },treat);
      }});
    }catch(error){
      if(token!==session||!dialog.open)return;
      console.warn('Falling back to the regular menu',error);
      dialog.classList.remove('wura-open');
      if(shop.real){view='real';real.open(shop,null,identity);}else brandCatalog();
    }
  }
  // Prices agreed by bargaining at a Market Lane stall: shop id → {item index: price}.
  const deals=new Map();
  const priceOf=(i)=>deals.get(shop.id)?.[i]??shop.products[i][2];
  let shop,view,practice,catalog,identity,receiptNumber=0;
  const closeButton = () => h('button.district-close',{type:'button','data-close':'','aria-label':'Close shop'},'×');
  function showProduct(product, opener) {
    if(shop.id==='skin-gourmet')shopAction('nkuto-item');
    session++;
    const title=h('h1',{tabIndex:-1},product.name);
    const gallery=h('div.brand-gallery', product.images.map((source,index)=>{
      const src=catalogImage(source);
      return src?h('img',{loading:index===0?'eager':'lazy',decoding:'async',src,alt:`${product.name}, photo ${index+1}`}):null;
    }));
    dialog.replaceChildren(h('header.atlas-head',shopHeading(identity,h('small',shop.name),title),closeButton()),
      h('div.kiosk-gallery-copy',h('p',product.unit),h('b',shelfPrice(shop,product.price)),
        product.unavailable?h('p','Sold out'):null),gallery,h('footer.atlas-foot.brand-catalog-actions',
        h('button',{type:'button',onclick:()=>{brandCatalog();dialog.querySelector(`[data-gallery="${opener}"]`)?.focus();}},'Back to products'),
        shop.id==='skin-gourmet'?h('button',{type:'button',onclick:()=>enterHaven(product.id)},'View in 3D'):null,
        shop.id!=='skin-gourmet'&&!product.unavailable&&product.url?.startsWith('https://')?h('a',{href:product.url,target:'_blank',rel:'noopener noreferrer'},'View on '+new URL(product.url).hostname+' ↗'):null));
    dialog.scrollTop=0;
    title.focus();
  }
  function brandCatalog() {
    const {products,photo,...shelfOptions}=brandShelf(shop);
    const title=h('h1',{tabIndex:-1},shop.name);
    const card=(product,loading)=>{
      const src=photo(product),index=products.indexOf(product);
      const image=src?h('img',{loading,decoding:'async',src,alt:''}):null;
      return h('article.kiosk-item-card',{dataset:{soldOut:Boolean(product.unavailable)}},
        image&&product.images?h('button.kiosk-item-cover',{type:'button','aria-label':'Photos of '+product.name,'data-gallery':index,onclick:()=>showProduct(product,index)},image):image,
        h('div.kiosk-item-text',h('strong',product.name),h('small',product.unit),
          product.price===null ? null : h('b',(product.sourceOnly?'From ':'')+shelfPrice(shop,product.price)),
          product.unavailable ? h('small.kiosk-stock',{dataset:{level:'out'}},'Sold out') : null));
    };
    const shelf=kioskShelf({...shelfOptions,products,photo,state:catalog,card,searchLabel:shop.id==='ama'?'Search the menu':'Search products'});
    const source=accraBrands[shop.id].source;
    const merchant=source?.startsWith('https://')?new URL(source):null;
    clear(dialog,
      h('header.atlas-head',shopHeading(identity,h('small',shop.category),title,shopReachBadge(shopServiceArea(shop))),closeButton()),
      shop.id==='skin-gourmet'&&storeFloor?h('button.district-primary.nh-enter',{type:'button',onclick:()=>enterHaven()},'Shopping bag ('+bag.count()+')'):null,
      shop.id==='skin-gourmet'?h('p.brand-catalog-note','Checkout is unavailable. Reopen the store to retry.'):h('p.brand-catalog-note','Catalog preview. ',merchant
        ?h('a',{href:merchant.href,target:'_blank',rel:'noopener noreferrer'},'Shop on '+merchant.hostname+' ↗')
        :'In-app ordering opens when this merchant is ready.'),
      shelf,practice ? h('footer.atlas-foot.brand-catalog-actions',h('button',{type:'button','data-plating':''},'Build a practice plate')):null);
    title.focus();
  }
  function render(focus=false){
    const cart=baskets.get(shop.id),total=shop.products.reduce((sum,p,i)=>sum+priceOf(i)*cart[i],0);
    const rows=shop.products.map(([name,unit,listed],i)=>{
      const price=priceOf(i), agreed=price!==listed?`<s>${money(listed)}</s> agreed `:'';
      if(view!=='browse'&&!cart[i])return '';
      return `<li><div><strong>${name}</strong><small>${unit} · ${agreed}${money(price)}</small></div>${view==='browse'?
        `<div class="quantity"><button aria-label="Remove ${name}" data-item="${i}" data-change="-1" ${!cart[i]?'disabled':''}>−</button><span>${cart[i]}</span><button aria-label="Add ${name}" data-item="${i}" data-change="1" ${cart[i]>=20?'disabled':''}>+</button></div>`:
        `<span>${cart[i]} × ${money(price)}</span>`}</li>`;
    }).join('');
    const title=view==='browse'?shop.name:view==='review'?'Review your basket':'Purchase complete';
    const service = shop.side && !shop.food;
    const receipt = service ? 'Service request' : shop.food || shop.mall || shop.centre || shop.street ? 'Counter pickup' : 'Stall pickup';
    dialog.innerHTML=`<header class="atlas-head"><div><small>${shop.food?'DEMO MENU':service?'DEMO SERVICE':'DEMO SHOP'} · ${view==='browse'?shop.category:shop.name}</small><h1 tabindex="-1">${title}</h1></div><button class="district-close" data-close aria-label="Close shop">×</button></header>
      ${view==='browse'&&displayPhoto(shop.id)?`<div class="stock-window"><img src="${displayPhoto(shop.id)}" alt=""/></div>`:''}
      ${view==='receipt'?`<p>Demo receipt ${String(receiptNumber).padStart(3,'0')} · ${receipt}</p>`:''}
      <ul class="stock-list">${rows}</ul><footer class="atlas-foot"><div><small>Total · wallet ${money(progress.wallet)}</small><strong>${money(total)}</strong></div>
      ${view==='browse'?`<button data-review class="district-primary" ${total?'':'disabled'}>Review basket</button>`:view==='review'?
      `<div class="sale-choices"><button data-edit>Edit basket</button><button data-buy class="district-primary" ${progress.canAfford(total)?'':'disabled'}>${progress.canAfford(total)?'Pay '+money(total):'Insufficient funds'}</button></div>`:`<button data-close class="district-primary">${shop.mall||shop.centre?'Back to the mall':shop.side?'Back to Palm Court':shop.street?'Back to the street':'Back to the market'}</button>`}</footer>`;
    if(view==='browse'){
      const lead=h('details.store-interest',h('summary','Interested in this storefront?'));
      const area=h('div');lead.append(area);
      lead.ontoggle=()=>{if(lead.open&&!area.childElementCount)contactForm(area,'store',[shop]);};
      dialog.querySelector('.stock-list').before(lead);
    }
    if(focus)dialog.querySelector('h1').focus();
  }
  dialog.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||view==='real')return;
    if(b.hasAttribute('data-close'))return dialog.close();
    if(b.hasAttribute('data-plating')){dialog.close();return practice?.();}
    if(b.hasAttribute('data-item')){
      const i=Number(b.dataset.item),cart=baskets.get(shop.id);
      cart[i]=Math.max(0,Math.min(20,cart[i]+Number(b.dataset.change)));
      render();const reused=dialog.querySelector('[aria-label="'+b.getAttribute('aria-label')+'"]');if(!reused.disabled)reused.focus();
    }else if(b.hasAttribute('data-review')){view='review';render(true);}
    else if(b.hasAttribute('data-edit')){view='browse';render(true);}
    else if(b.hasAttribute('data-buy')&&view==='review'){
      const cart=baskets.get(shop.id),total=shop.products.reduce((sum,p,i)=>sum+priceOf(i)*cart[i],0);
      const items=shop.products.map(([name],i)=>({name,qty:cart[i]})).filter(item=>item.qty);
      if(!progress.purchase(shop.id,total,items))return render();
      view='receipt';receiptNumber++;render(true);
    }
  });
  dialog.addEventListener('close',()=>{
    for(const node of dialog.parentElement.querySelectorAll('[data-supper-inert]')){
      node.inert=false;delete node.dataset.supperInert;
    }
    endVisit();if(view==='receipt')baskets.delete(shop.id);if(view==='real')real.close();dialog.classList.remove('store-kiosk','ww-direct','nh-direct');onClose();});
  return {
    get bag(){return bag;},
    refreshHaven(){return refreshCollection(flagship,storeFloor);},
    attachHaven(floor){storeFloor=floor;},
    get showroom(){return dialog.open?haven:null;},
    prepare(store) {
      if(store.real?.woo||(store.niche&&!store.real))return;
      if(store.real)real.prepare(store);
      else if(accraBrands[store.id])warmKiosk(brandShelf(store));
      else warmShopImages([displayPhoto(store.id)]);
    },
    open(store,{add,assistedBasket,practicePlate,productId,inspect,table,sample}={}){
      endVisit();
      if(store.niche&&!store.real){
        shop=store;view='niche';
        haven=nicheView(dialog,shop,cue,sample);
        dialog.showModal();return;
      }
      if(store.real?.woo)return openConnected(store);
      if(accraBrands[store.id]?.comingSoon){
        shop=store;view='soon';
        clear(dialog,h('header.atlas-head',h('h1',store.name),
          h('button.district-close',{type:'button',onclick:()=>dialog.close(),'aria-label':'Close'},'×')),
          h('section.store-interest',h('h2','Opening soon'),h('p','This counter isn’t taking orders yet.')));
        dialog.showModal();return;
      }
      identity=shopIdentity(store);
      applyShopIdentity(dialog,identity);
      if(store.real&&(store.id!=='ama'||assistedBasket||!store.real.products.length||!/^waakye wura(\b|$)/i.test(store.real.name))){shop=store;view='real';return real.open(store,assistedBasket,identity);}
      if(accraBrands[store.id]){
        shop=store;view='brand';practice=practicePlate;catalog=kioskState();
        dialog.classList.add('store-kiosk');
        const index=accraBrands[shop.id].catalog.findIndex(product=>product.id===productId && product.images);
        // InlineJS adds its own payment frame under document.body. A native
        // modal would place that frame behind the dialog and make it inert.
        if(shop.id==='skin-gourmet'||(shop.id==='ama'&&shop.real)){
          dialog.classList.add(shop.id==='ama'?'ww-direct':'nh-direct');
          for(const sibling of dialog.parentElement.children){
            if(sibling===dialog||sibling.inert||sibling.tagName==='DIALOG')continue;
            sibling.inert=true;sibling.dataset.supperInert='';
          }
          dialog.show();
        }else dialog.showModal();
        if(shop.id==='skin-gourmet')shopAction('nkuto-open');
        if(shop.id==='ama')openMenu(table);
        else if(shop.id==='skin-gourmet')enterHaven(productId??(inspect?undefined:'catalog'));
        else if(index>=0)showProduct(accraBrands[shop.id].catalog[index],index);
        else brandCatalog();
        return;
      }
      shop=store;view='browse';if(!baskets.has(shop.id))baskets.set(shop.id,shop.products.map(()=>0));
      // Coming from a bargain: the agreed item is already in the basket.
      if(add!==undefined){const cart=baskets.get(shop.id);cart[add]=Math.max(1,cart[add]);}
      dialog.showModal();render(true);
    },
    deal(shopId,index,price){deals.set(shopId,{...deals.get(shopId),[index]:price});}};
}
