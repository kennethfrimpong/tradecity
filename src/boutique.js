import catalog from '../commerce/src/boutique-catalog.json';
import { api, cedis, clear, h, signInCard } from './business/kit.js';
import { tradeCityMark } from './tradecity-mark.js';
import { fabricEditions } from './boutique-fabrics.js';
import { startShowcase } from './boutique-showcase.js';
import './boutique.css';
import './ui-system.css';
import './boutique-system.css';
import './ui-theme.js';

const thumbnails = import.meta.glob('./assets/boutique-thumbs/*.webp', { eager:true, query:'?url', import:'default' });

const filters = { outfit:'Outfits', pet:'Pets', escort:'Escorts', room:'Private rooms', vehicle:'Vehicles' };
const params = new URLSearchParams(location.search);
const defaultId = catalog.find(item=>!item.retired&&item.id===params.get('item'))?.id ?? catalog[0].id;
let selected = catalog.find(item=>item.id===defaultId), category = selected.kind, showOwned=false, revision=0, busy=false, walk=false, fabric=0;
let account = { owned: [], equipped: {}, preview: false }, ready=false;
const openStreet = new URL(location.href);
for (const key of ['boutique','receipt','reference','trxref','item','atlas']) openStreet.searchParams.delete(key);
openStreet.searchParams.set('city','tradecity');
openStreet.hash='';
const button=(text, action, props={})=>h('button', { type:'button', onclick:action, ...props }, text);
const canvas=h('canvas', { tabIndex:0, 'aria-label':'Rotatable 3D product preview. Use the left and right arrow keys.' });
const noModel=h('span.boutique-loading',{role:'status'},'Preparing 3D preview…');
const lines=h('nav.boutique-filters',{'aria-label':'Boutique categories'});
const angles=h('div.boutique-angles',{'aria-label':'View of the model'});
const previewToggle=button('Movement',()=>{
  walk=!walk;showcase.walk?.(walk);
  previewToggle.setAttribute('aria-pressed',String(walk));
},{'aria-pressed':'false',className:'boutique-motion'});
const stageTools=h('div.boutique-stage-tools',angles,previewToggle);
const fabrics=h('div.boutique-swatches',{'aria-label':'Fabric choices'});
let comparison=params.get('compare')==='1';
const legends=h('div.boutique-editions',{'aria-label':'Fabrics from left to right'});
const stage=h('section.boutique-stage',canvas,noModel,legends,stageTools);
const details=h('section.boutique-detail');
const notice=h('p.boutique-notice',{role:'status'});
const shelf=h('div.boutique-shelf');
const page=h('main.boutique', h('header.boutique-header', h('a.boutique-brand',{href:openStreet.href},
  h('img',{src:tradeCityMark,alt:'',width:30,height:30}),'TradeCity',h('span','Boutique')),
  h('a.boutique-back',{href:openStreet.href},'Back to the street')),h('div.boutique-content',
  h('div.boutique-heading',h('h1','The Boutique')),
  lines,h('div.boutique-spotlight',stage,details),notice,shelf));
replacePage();

function replacePage() {
  document.title='The Boutique · TradeCity';
  document.getElementById('app').replaceChildren(page);
}
const showcase=startShowcase(canvas,()=>{noModel.textContent='3D preview is unavailable on this device.';});
function items() { return catalog.filter(item=>item.kind===category && (showOwned ? account.owned.includes(item.id) : !item.retired)); }
function drawFilters() {
  clear(lines, Object.entries(filters).map(([kind,name])=>button(name,()=>{
    category=kind;
    choose(items()[0]??null);
  },{'aria-pressed':String(kind===category)})),button('My collection',()=>{
    showOwned=!showOwned;
    if (!items().length && showOwned) category=catalog.find(item=>account.owned.includes(item.id))?.kind??category;
    choose(items()[0]??null);
  },{'aria-pressed':String(showOwned)}));
}
function drawShelf() {
  clear(shelf, items().map(item=>{
    // A picture of the piece itself, rendered from the showcase models; its finish shows behind it.
    const picture=thumbnails[`./assets/boutique-thumbs/${item.id}.webp`];
    const swatch=h('i',{'aria-hidden':'true'},picture?h('img',{src:picture,alt:'',loading:'lazy',decoding:'async'}):null);
    swatch.style.setProperty('--sample',item.finish);
    return button([swatch,h('strong',item.name),h('small',item.subtitle)],()=>choose(item),{'aria-pressed':String(selected?.id===item.id)});
  }));
}
function drawPreviewTools(item) {
  stageTools.hidden=item.kind==='room'||item.kind==='vehicle';
  previewToggle.textContent=item.kind==='pet'?'Walk':'Movement';
  previewToggle.setAttribute('aria-pressed',String(walk));
  const options = item.kind==='pet'
    ? [['front','Front'],['side','Side'],['detail','Close-up']]
    : [['front','Front'],['back','Back'],['detail','Detail']];
  clear(angles, options.map(([view,label])=>button(label,event=>{
    showcase.view?.(view);
    for (const control of angles.children) control.setAttribute('aria-pressed',String(control===event.currentTarget));
  },{'aria-pressed':String(view==='front')})));
}

function drawDetails() {
  const item=selected;
  if(!item){clear(details,h('h2','Your collection is empty here'),h('p','Choose another category or return to the full catalog.'));return;}
  const owned=account.owned.includes(item.id), worn=account.equipped[item.kind]===item.id;
  const cost=owned?'In your collection':cedis(item.price);
  const primary=(text,action)=>button(text,action,{className:'boutique-primary',disabled:busy||!ready});
  let actions;
  if(!owned) actions=account.preview ? primary('Test checkout',()=>purchase(item)) : h('small','Checkout is available in the friends preview.');
  else if(item.kind==='vehicle') actions=h('a.boutique-primary',{href:'?city=tradecity&garage=1'},'Open garage');
  else if(item.kind==='room') actions=primary('Host private room',()=>host(item));
  else actions=primary(worn?'Remove from player':'Equip',()=>equip(item,worn));
  const compare=fabricEditions[item.id] ? button(comparison?'Single outfit':'Compare fabrics',()=>{
    comparison=!comparison;
    choose(item);
  },{className:'boutique-secondary','aria-pressed':String(comparison)}) : null;
  const editions=fabricEditions[item.id];
  fabrics.hidden=!editions;
  clear(fabrics, editions?.map((edition,index)=>{
    // A close-up of the cloth itself; its colours show until the picture loads.
    const cloth=thumbnails[`./assets/boutique-thumbs/${item.id}-${index}.webp`];
    const swatch=h('i',{'aria-hidden':'true'},cloth?h('img',{src:cloth,alt:'',decoding:'async'}):null);
    swatch.style.background=edition.colors ? `linear-gradient(115deg,${edition.colors.join(',')})` : item.finish;
    return button([swatch,edition.name],()=>{
      fabric=index;comparison=false;choose(item);
    }, {'aria-pressed':String(!comparison&&index===fabric)});
  }) ?? []);
  if(editions && (comparison || fabric!==0)) actions=null;
  const react=item.kind==='pet'?button('See reaction',()=>showcase.react?.(),{className:'boutique-secondary'}):null;
  clear(details,h('span.boutique-kind',filters[item.kind]),h('h2',item.name),h('strong.boutique-subtitle',item.subtitle),
    h('p',item.description),fabrics, !comparison && fabric===0?h('strong.boutique-price',cost):null,
    h('div.boutique-actions',compare,actions,react),
    !comparison && fabric!==0 ? h('small','Preview fabric') : null,
    !comparison && fabric===0 && !owned && account.preview ? h('small','Test purchase. No charge.') : null);
}
async function choose(item) {
  const request=++revision;
  if(item?.id!==selected?.id)fabric=0;
  if(!fabricEditions[item?.id])comparison=false;
  if(comparison)params.set('compare','1');else params.delete('compare');
  stage.closest('.boutique-spotlight').classList.toggle('comparing',comparison);
  legends.hidden=!comparison;
  clear(legends,comparison?fabricEditions[item.id].map(edition=>h('span',edition.name)):[]);
  selected=item;walk=false;
  drawFilters();drawShelf();drawDetails();
  if(!item){stage.hidden=true;return;}
  stage.hidden=false;
  drawPreviewTools(item);
  stage.style.setProperty('--tone',item.finish);
  params.set('item',item.id);
  history.replaceState(null,'',location.pathname+'?'+params.toString());
  noModel.hidden=false;noModel.textContent='Preparing 3D preview…';
  try { await showcase.show(item,comparison?fabricEditions[item.id]:null,fabricEditions[item.id]?.[fabric]); if(request===revision)noModel.hidden=true; }
  catch(error) {
    console.error('Boutique model could not load', item.id, error);
    if(request===revision)noModel.textContent='3D preview could not load.';
  }
}
async function action(work) {
  if(busy)return;
  busy=true;notice.textContent='';drawDetails();
  try { await work(); }
  catch(error) { notice.textContent=error.message; }
  finally { busy=false;drawDetails();drawShelf(); }
}
function purchase(item){
  return action(async()=>{
    const session=await api('/auth/me');
    if(item.kind==='vehicle'&&!session.user?.email&&!session.user?.phone){
      const dialog=h('dialog.boutique-signin');
      signInCard(dialog,{title:'Save your vehicle',intro:'Create an account or sign in to keep your purchase and parking spot.',
        onSignedIn:()=>{dialog.close();void purchase(item);}});
      dialog.addEventListener('close',()=>dialog.remove(),{once:true});
      document.body.append(dialog);dialog.showModal();
      return;
    }
    if(!session.user)await api('/auth/guest',{method:'POST'});
    const result=await api('/boutique/checkout',{method:'POST',body:{item:item.id}});
    const checkout=new URL(result.authorizationUrl);
    if(checkout.protocol!=='https:'&&checkout.origin!==location.origin)throw new Error('The checkout address is unavailable.');
    location.assign(checkout);
  });
}
function equip(item,worn){
  return action(async()=>{
    const result=await api('/boutique/equip/'+item.kind,{method:'PUT',body:{item:worn?null:item.id}});
    account={...account,...result};
    notice.textContent=worn?'Removed from your player.':item.name+' is ready when you enter the street.';
  });
}
function host(item){
  return action(async()=>{
    const {token}=await api('/boutique/host',{method:'POST',body:{item:item.id}});
    const location=new URL(openStreet);
    location.searchParams.set('arrival',item.arrival);
    const fragment=new URLSearchParams({host:token});
    location.hash=fragment;window.location.assign(location);
  });
}
async function load() {
  try {
    account=await api('/boutique');
    ready=true;
    const reference=params.get('receipt');
    if (reference && /^TCB-[0-9A-F]{24}$/.test(reference)) {
      const result=await api('/boutique/verify/'+reference,{method:'POST'});
      if(result.paid){
        account={...account,...result};params.delete('receipt');params.delete('reference');params.delete('trxref');
        const paid=catalog.find(item=>item.id===result.item);
        if (paid) {category=paid.kind;choose(paid);notice.textContent=paid.name+' is now in your collection.';}
      } else notice.textContent='The test payment has not cleared. You can reopen checkout.';
    }
  } catch(error) { notice.textContent=error.message; }
  drawDetails();drawFilters();drawShelf();
}
choose(selected);
load();
