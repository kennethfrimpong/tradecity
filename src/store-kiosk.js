import { h } from './business/kit.js';
import { warmShopImages } from './store-photos.js';
import './store-kiosk.css';

export const kioskState=()=>({selected:'', query:'', available:false, sort:'featured'});
export function productGroup(product, shopId) {
  const {name,kind}=product;
  if(shopId==='skin-gourmet'){
    if(/box|lip /i.test(name))return 'Gifts & lip care';
    if(/oil blends|shimmer/i.test(name))return 'Body oils';
    return 'Shea butter';
  }
  if(shopId==='ama'){
    if(/waakye/i.test(name))return 'Waakye';
    if(/water|drink|juice|sobolo/i.test(name))return 'Drinks';
    return 'Rice meals';
  }
  if(shopId==='sips-munchies'){
    if(/juice/i.test(name))return 'Juices';
    if(/yogurt/i.test(name))return 'Yogurt';
    return 'Brukina';
  }
  return kind==='service'?'Services':'Products';
}

function productGroups(products, group) {
  const groups=new Map();
  for(const item of products){
    const label=group(item);
    if(!groups.has(label))groups.set(label,[]);
    groups.get(label).push(item);
  }
  return groups;
}

function featuredProducts(products, available) {
  const inStock=products.filter(available);
  return (inStock.length ? inStock : products).slice(0,4);
}

const categoryPhoto=(items,photo)=>photo(items.find(photo)??items[0]);
const rowSize=()=>matchMedia('(max-width: 650px)').matches ? 2 : 4;

export function warmKiosk({products,group,photo,available}) {
  if(products.length<=6){
    warmShopImages(products.slice(0,rowSize()).map(photo));
    return;
  }
  const groups=productGroups(products,group);
  const categories=groups.size>1 ? [...groups.values()].map(items=>categoryPhoto(items,photo)) : [];
  const firstRow=featuredProducts(products,available).slice(0,rowSize()).map(photo);
  warmShopImages([...categories,...firstRow]);
}

export function kioskShelf({products, searchLabel='Search products', state, group, photo, price, available, card}) {
  const row=rowSize();
  const cards=items=>items.map((item,index)=>card(item,index<row?'eager':'lazy'));
  // A handful of products fits on one screen: search, sort and filters would only get in the way.
  if(products.length<=6)return h('div.kiosk-shelf',h('div.kiosk-results',h('section.kiosk-products-section',
    products.length?h('div.kiosk-item-grid',cards(products)):h('p.kiosk-empty','Nothing on sale here yet.'))));
  const groups=productGroups(products,group);
  const featured=featuredProducts(products,available);
  const data=h('div.kiosk-results');
  const input=h('input',{type:'search',placeholder:searchLabel,'aria-label':searchLabel,value:state.query});
  const sort=h('select',{'aria-label':'Sort products'},
    Object.entries({featured:'Featured',ascending:'Price: low to high',descending:'Price: high to low',name:'Name: A to Z'})
      .map(([id,title])=>h('option',{value:id,selected:id===state.sort},title)));
  const stock=h('input',{type:'checkbox',checked:state.available});
  const select=(name,button)=>{state.selected=name;render();data.querySelector(button)?.focus();};
  function render() {
    const query=state.query.toLowerCase().trim().split(/\s+/).filter(Boolean);
    let shown=products.filter(item=>(!state.selected||group(item)===state.selected)&&
      (!state.available||available(item))&&query.every(word=>[item.name,item.unit,item.description,group(item)].join(' ').toLowerCase().includes(word)));
    if(state.sort!=='featured'){
      shown=[...shown].sort(state.sort==='name'?(a,b)=>a.name.localeCompare(b.name,'en'):(a,b)=>{
        if(price(a)===null||price(b)===null)return Number(price(a)===null)-Number(price(b)===null);
        return (price(a)-price(b))*(state.sort==='ascending'?1:-1);
      });
    }
    const landing=!state.selected&&!query.length&&!state.available&&state.sort==='featured';
    data.replaceChildren();
    if(landing&&groups.size>1){
      data.append(h('section.kiosk-categories-section',h('h2','Shop by category'),
        h('div.kiosk-group-grid',[...groups].map(([label,items],index)=>{
          const src=categoryPhoto(items,photo);
          return h('button.kiosk-group-card',{type:'button',onclick:()=>select(label,'.kiosk-back')},
            src?h('img',{loading:index<3?'eager':'lazy',decoding:'async',src,alt:''}):null,
            h('span',label),h('small',`${items.length} ${items.length===1?'item':'items'}`));
        }))));
    }
    if(state.selected){
      data.append(h('button.kiosk-back',{type:'button',onclick:()=>select('','.kiosk-group-card')},'All categories'));
    }
    const title=landing?'Featured products':state.selected||'Products';
    const items=landing?featured:shown;
    data.append(h('section.kiosk-products-section',
      h('div.kiosk-section-head',h('h2',title),!landing?h('span',{role:'status'},`${shown.length} ${shown.length===1?'result':'results'}`):null),
      items.length?h('div.kiosk-item-grid',cards(items)):h('p.kiosk-empty','No matching products. Try another search.'),
      landing&&featured.length<products.length?h('button.kiosk-all-items',{type:'button',onclick:()=>{
        state.sort='name';sort.value=state.sort;render();sort.focus();
      }},'See all products'):null));
  }
  input.oninput=()=>{state.query=input.value;render();};
  sort.onchange=()=>{state.sort=sort.value;render();};
  stock.onchange=()=>{state.available=stock.checked;render();};
  render();
  return h('div.kiosk-shelf',h('div.kiosk-tools',input,sort,h('label',stock,'Available now')),data);
}
