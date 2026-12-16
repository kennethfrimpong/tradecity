import {connectorPanel} from './woo-operations.js';
import {api,busy,clear,field,h,sheet} from './kit.js';

function action(name,fn,style='secondary'){
  const el=h('button.'+style,{type:'button',onclick:()=>busy(el,fn).catch(()=>{})},name);
  return el;
}
const post=(path,body={})=>api(path,{method:'POST',body});
function pairing(shop,admin){
  return action('Get pairing code',async()=>{
    const {code}=await post((admin?'/admin/woo/':'/shops/woo/')+shop.slot+'/code');
    const input=h('input',{value:code,readOnly:true,autocomplete:'off',onfocus:e=>e.target.select()});
    const dialog=sheet('Connect '+shop.host,h('p','Open WooCommerce → TradeCity in WordPress and paste this one-time code. It expires in ten minutes.'),
      input,action('Copy code',()=>navigator.clipboard.writeText(code),'primary'));
    const timer=setTimeout(()=>dialog.close(),600000);
    dialog.addEventListener('close',()=>{clearTimeout(timer);input.value='';});
  },'primary');
}
function status(shop){
  return h('div',h('strong',shop.host),h('p.muted',!shop.paired?'Awaiting connection':(shop.published?'Published':'In review')+
    (shop.synced?' · Refreshed '+new Date(shop.synced).toLocaleString():' · Waiting for first refresh')),
    shop.problem?h('p',{role:'alert'},shop.problem):null);
}
export function vendorWoo(id){
  const panel=h('section.board.stack',{hidden:true});
  api('/shops/woo/vendor/'+id).then(({shop})=>{
    if(!shop)return;
    panel.hidden=false;
    panel.append(h('h3','WooCommerce'),status(shop),shop.paired?h('p','Manage product selection and stock in WooCommerce → TradeCity.'):pairing(shop,false));
  }).catch(()=>{});
  return panel;
}
export async function wooEditor(target,slots){
  const [{shops,requests},{vendors}]=await Promise.all([api('/admin/woo'),api('/admin/vendors')]);
  const render=()=>wooEditor(target,slots);
  const rows=shops.map(shop=>{
    const change=async action=>{await post('/admin/woo/'+shop.slot+'/'+action);await render();};
    const controls=h('div.actions');
    if(!shop.paired)controls.append(shop.vendor_id||shop.assigned?h('a',{href:'/businesses/#woocommerce',target:'_blank',rel:'noopener'},'Owner setup page ↗'):pairing(shop,true));
    else{
      controls.append(action('Refresh now',()=>change('refresh')),action(shop.published?(shop.bridge?'Restore original checkout':'Unpublish'):'Publish',()=>{
        if(!shop.published&&!confirm('Publish the reviewed collection at '+shop.slot+' and enable real checkout with '+shop.host+'?'))return;
        return change(shop.published?'pause':'publish');
      },'primary'));
    }
    if(!shop.bridge)controls.append(action('Revoke',()=>{
      if(confirm('Remove the pairing, cancel outstanding codes and unpublish this shop?'))return change('revoke');
    }));
    return h('section.board.stack',h('h3',shop.name),status(shop),h('small',shop.slot+' · '+(shop.items??0)+' items'),controls);
  });
  const input=(required=true)=>h('input',{required});
  const host=input(),name=input(),pickup=input(false);
  const available=slots.filter(s=>!['ama','skin-gourmet','sips-munchies'].includes(s.id)&&!shops.some(shop=>shop.slot===s.id));
  const linked=vendors.filter(v=>v.status!=='paused'&&available.some(s=>s.id===v.slot_id));
  const vendor=h('select',h('option',{value:''},'Managed by admin'),...requests.map(r=>h('option',{value:'request-'+r.id},r.host+' · '+r.email)),...linked.map(v=>h('option',{value:v.id},v.display_name+' · '+(v.market_country||'Global'))));
  const slot=h('select',{required:true});
  function assign(){
    const request=requests.find(r=>'request-'+r.id===vendor.value);
    host.readOnly=!!request;host.value=request?.host||'';
    const selected=linked.find(v=>String(v.id)===vendor.value);
    const options=available.filter(s=>selected?s.id===selected.slot_id:!vendors.some(v=>v.slot_id===s.id));
    clear(slot,...options.map(s=>h('option',{value:s.id},s.name+' · '+s.id)));
    name.value=selected?.display_name||'';
  }
  vendor.onchange=assign;assign();
  const submit=h('button.primary',{type:'submit'},'Approve shop');
  const form=h('form.board.stack',{onsubmit:e=>{
    e.preventDefault();
    busy(submit,async()=>{
      const request=requests.find(r=>'request-'+r.id===vendor.value);
      if(request&&!confirm('Have you verified that '+request.email+' controls '+request.host+'? Approval lets this account pair that domain.'))return;
      await post('/admin/woo',{requestId:request?.id,host:host.value.trim(),slot:slot.value.trim(),name:name.value.trim(),
        pickup:pickup.value.trim(),vendor:!request&&vendor.value?Number(vendor.value):null});
      await render();
    }).catch(()=>{});
  }},h('h3','Add a WooCommerce shop'),h('p','Confirm ownership and the in-game location first. Pairing creates a private draft.'),
    h('div.grid2',field('Store name',name),field('Domain',host,'For example, shop.example.com'),
      field('Applicant or existing owner',vendor,'Verify ownership independently before approving a request.'),field('Map location',slot),field('Pickup details (optional)',pickup)),h('div',submit));
  clear(target,await connectorPanel(),...rows,form);
}
