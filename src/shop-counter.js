import { displayPhoto } from './district.js';
import { money } from './menu.js';
import { progress } from './progress.js';
import { createRealCounter } from './real-shop.js';
import { accraBrands } from './accra-brand-catalog.js';
import { h } from './business/kit.js';
import { catalogImage } from './accra-brand-media.js';
import { kioskShelf,kioskState,productGroup } from './store-kiosk.js';
export function createShopCounter(dialog,onClose,viewOrder,shopHelp) {
  // Shops a real vendor has taken over sell for real money (src/real-shop.js).
  const real=createRealCounter(dialog,viewOrder,shopHelp);
  const baskets=new Map();
  // Prices agreed by bargaining at a Market Lane stall: shop id → {item index: price}.
  const deals=new Map();
  const priceOf=(i)=>deals.get(shop.id)?.[i]??shop.products[i][2];
  let shop,view,practice,catalog,receiptNumber=0;
  const closeButton = () => h('button.district-close',{type:'button','data-close':'','aria-label':'Close shop'},'×');
  function productImage(src,alt) {
    const image=catalogImage(src);
    return image ? h('img',{src:image,alt,loading:'lazy'}) : null;
  }
  function showProduct(product, opener) {
    const title=h('h1',{tabIndex:-1},product.name);
    const gallery=h('div.brand-gallery', product.images.map((src,index)=>productImage(src,`${product.name}, photo ${index+1}`)));
    dialog.replaceChildren(h('header.atlas-head',h('div',h('small',shop.name),title),closeButton()),
      h('div.kiosk-gallery-copy',h('p',product.unit),h('b',money(product.price)),
        product.unavailable?h('p','Sold out'):null),gallery,h('footer.atlas-foot.brand-catalog-actions',
        h('button',{type:'button',onclick:()=>{brandCatalog();dialog.querySelector(`[data-gallery="${opener}"]`)?.focus();}},'Back to products')));
    dialog.scrollTop=0;
    title.focus();
  }
  function brandCatalog() {
    const {catalog:products}=accraBrands[shop.id];
    const title=h('h1',{tabIndex:-1},shop.name);
    const photo=product=>{
      const src=product.images?.[0]??product.photo;
      return src?catalogImage(src):null;
    };
    const card=product=>{
      const src=photo(product),index=products.indexOf(product);
      const image=src?h('img',{src,alt:'',loading:'lazy'}):null;
      return h('article.kiosk-item-card',{dataset:{soldOut:Boolean(product.unavailable)}},
        image&&product.images?h('button.kiosk-item-cover',{type:'button','aria-label':'Photos of '+product.name,'data-gallery':index,onclick:()=>showProduct(product,index)},image):image,
        h('div.kiosk-item-text',h('strong',product.name),h('small',product.unit),
          product.price===null ? null : h('b',(product.sourceOnly?'From ':'')+money(product.price)),
          product.unavailable ? h('small.kiosk-stock',{dataset:{level:'out'}},'Sold out') : null));
    };
    const shelf=kioskShelf({products,state:catalog,photo,card,group:p=>productGroup(p,shop.id),
      price:p=>p.price,available:p=>p.price!==null&&!p.unavailable&&!p.sourceOnly});
    dialog.replaceChildren(
      h('header.atlas-head',h('div',h('small',shop.category),title),closeButton()),
      h('p.brand-catalog-note','Catalog preview. In-app ordering opens when this merchant is ready.'),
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
      `<div class="sale-choices"><button data-edit>Edit basket</button><button data-buy class="district-primary" ${progress.canAfford(total)?'':'disabled'}>${progress.canAfford(total)?'Pay '+money(total):'Not enough cedis'}</button></div>`:`<button data-close class="district-primary">${shop.mall||shop.centre?'Back to the mall':shop.side?'Back to Palm Court':shop.street?'Back to the street':'Back to the market'}</button>`}</footer>`;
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
  dialog.addEventListener('close',()=>{if(view==='receipt')baskets.delete(shop.id);if(view==='real')real.close();dialog.classList.remove('store-kiosk');onClose();});
  return {open(store,{add,assistedBasket,practicePlate,productId}={}){
      if(store.real){shop=store;view='real';return real.open(store,assistedBasket);}
      if(accraBrands[store.id]){
        shop=store;view='brand';practice=practicePlate;catalog=kioskState();
        dialog.classList.add('store-kiosk');
        const index=accraBrands[shop.id].catalog.findIndex(product=>product.id===productId && product.images);
        dialog.showModal();
        if(index>=0)showProduct(accraBrands[shop.id].catalog[index],index);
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
