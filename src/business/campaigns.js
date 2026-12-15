import {analyticsPlacements} from '../ad-board-layout.js';
import {drawArtwork,aspectFor} from '../ad-artwork.js';
import {api,h,clear,field,usd,shopPrice,parseUsd,forInput,ask,busy,toast} from './kit.js';
import regions from '../../commerce/src/regions.json';
import './campaigns.css';

const quote = b => b.currency === 'GHS' ? shopPrice(b.amount) : usd(b.amount);
const boards=new Map(analyticsPlacements.map(b=>[b.id,b]));
const name=id=>boards.get(id)?.name??id;
const countryNames=new Intl.DisplayNames(['en'],{type:'region'});
const option=(value,label)=>h('option',{value},label);
const date=iso=>new Date(iso).toLocaleDateString('en-GB',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const statuses={submitted:'In review',approved:'Awaiting test payment',scheduled:'Scheduled',live:'Running',declined:'Declined',expired:'Expired',ended:'Ended',cancelled:'Stopped'};
const sorted=items=>items.sort((a,b)=>name(a.id).localeCompare(name(b.id)));
const regionsList=Object.values(regions).flat().map(code=>[code,countryNames.of(code)]).sort((a,b)=>a[1].localeCompare(b[1]));

function rates(placements,rates,save){
  const eligible=sorted(placements.filter(p=>p.enabled&&!p.hasImage&&!p.headline&&!p.byline&&
    !p.countries.length&&!p.startsAt&&!p.endsAt));
  const inventory=new Map(rates.map(p=>[p.id,p.rate]));
  const slot=h('select',{required:true},eligible.map(p=>option(p.id,name(p.id))));
  const rate=h('input',{type:'number',min:0.01,step:0.01,max:10000,required:true,inputMode:'decimal'});
  const remove=h('button.secondary',{type:'button',onclick:()=>save(remove,slot.value,null)},'Stop new requests');
  const submit=h('button.primary',{type:'submit'},'List placement');
  function sync(){
    rate.value=forInput(inventory.get(slot.value));
    remove.hidden=!inventory.has(slot.value);
    submit.textContent=remove.hidden?'List placement':'Update rate';
  }
  slot.onchange=sync;sync();
  return h('section.board.stack',h('h2','Available space'),
    h('p.muted','Only blank placements are eligible. Unlisting prevents new requests and preserves existing reservations.'),
    eligible.length?h('form.flight-form',{onsubmit:e=>{e.preventDefault();save(submit,slot.value,parseUsd(rate.value));}},
      field('Location',slot),field('Daily test rate · USD',rate),h('div.flight-actions',submit,remove)):h('p','No blank placements available.'),
    h('div.flight-list',sorted(rates).map(b=>h('button.secondary',{type:'button',onclick:()=>{slot.value=b.id;sync();rate.focus();}},name(b.id)+' · '+usd(b.rate)+'/day'))));
}

function compose(items,submit){
  const picker=h('select',sorted(items).map(b=>option(b.id,name(b.id)+' · '+usd(b.rate)+'/day')));
  const countries=h('select',option('','Worldwide'),regionsList.map(([code,label])=>option(code,label)));
  const tomorrow=new Date(Date.now()+86400000).toISOString().slice(0,10);
  const start=h('input',{type:'date',min:tomorrow,max:new Date(Date.now()+180*86400000).toISOString().slice(0,10),value:tomorrow,required:true});
  const days=h('input',{type:'number',min:1,max:30,step:1,value:3,required:true});
  const headline=h('input',{type:'text',maxLength:48,required:true,placeholder:'What are you promoting?'});
  const byline=h('input',{type:'text',maxLength:76,placeholder:'Optional supporting text'});
  const palette=h('select',option('forest','Forest'),option('indigo','Indigo'),option('clay','Clay'));
  const canvas=h('canvas',{'aria-label':'Campaign preview'}),summary=h('strong'),size=h('small');
  const send=h('button.primary',{type:'submit'},'Submit for review');
  const input=h('input',{type:'file',accept:'image/png,image/jpeg,image/webp'});
  let image=null,loading=false,seq=0;
  const data=()=>({placement:picker.value,country:countries.value||null,start:start.value,days:Number(days.value),
    expectedAmount:items.find(b=>b.id===picker.value).rate*Number(days.value),headline:headline.value.trim(),
    byline:byline.value.trim(),palette:palette.value});
  function update(){
    const b=boards.get(picker.value)??{id:picker.value},creative=data();
    const ratio=aspectFor(b);
    size.textContent=Math.round(Math.min(1,ratio)*1200)+' × '+Math.round(Math.min(1,1/ratio)*1200)+' px recommended';
    summary.textContent=days.validity.valid?usd(creative.expectedAmount)+' total · simulated':'Choose 1–30 days';
    drawArtwork(canvas,b,{...creative,enabled:true,headline:creative.headline||'Your headline'},image);
  }
  input.onchange=async()=>{
    const file=input.files[0],id=++seq;
    image=null;loading=Boolean(file);input.setCustomValidity('');
    if(!file){update();return;}
    const url=URL.createObjectURL(file);
    try{
      if(file.size>2097152||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error();
      const img=new Image();img.src=url;await img.decode();
      if(img.naturalWidth*img.naturalHeight>16000000)throw Error();
      if(seq===id)image=img;
    }catch{if(seq===id){input.setCustomValidity('Choose a still JPEG, PNG or WebP under 2 MB and 16 megapixels.');input.reportValidity();}}
    finally{URL.revokeObjectURL(url);if(seq===id){loading=false;update();}}
  };
  const form=h('form.flight-form',{oninput:update,onsubmit:e=>{
    e.preventDefault();if(loading)return;
    const body=data();
    if(!image)return submit(send,{body});
    const form=new FormData();form.set('creative',JSON.stringify(body));form.set('image',input.files[0]);submit(send,{form});
  }},field('Location',picker),field('Audience',countries),field('First day · UTC',start),field('Days',days),
    field('Headline',headline),field('Supporting line',byline),field('Artwork · optional',input),field('Text palette',palette),
    h('div.flight-actions',summary,send));
  update();
  return h('section.board.stack',h('h2','Request ad space'),
    h('p.muted','Choose a location and audience. After approval, pay within 24 hours or before the start date, whichever comes first.'),
    h('div.flight-compose',h('div.flight-preview',canvas,size),form));
}

export async function campaigns(target,vendor){
  const admin=!vendor,path=admin?'/admin/bookings':'/vendor/'+vendor+'/bookings';
  const mount=h('div.flight-root.stack');
  clear(target,mount);
  const reload=async()=>{
    const [{bookings,boards:listed},inventory]=await Promise.all([api(path),admin?api('/admin/ad-placements'):null]);
    const act=(button,url,options,label)=>busy(button,async()=>{
      await api(url,options);toast(label);await reload();
    }).catch(()=>{});
    const review=(b,label,decision)=>h('button.'+(decision==='approve'?'primary':'secondary'),{onclick:async e=>{
      const btn=e.currentTarget;
      const note=decision==='approve'?'':await ask(label,'Reason shown to the merchant',label);
      if(note===null)return;
      if(decision!=='approve'&&!note)return toast('Please include a reason.','error');
      act(btn,path+'/'+b.id,{method:'PATCH',body:{decision,note}},'Decision saved.');
    }},label);
    const action=(b,label,key)=>h('button.'+(key==='cancel'?'secondary':'primary'),{onclick:e=>{
      if(key==='cancel'&&!confirm('Withdraw this request?'))return;
      act(e.currentTarget,path+'/'+b.id+'/'+key,{method:'POST'},key==='cancel'?'Request withdrawn.':'Simulated payment verified.');
    }},label);
    function card(b){
      const controls=h('div.flight-actions');
      if(admin){
        if(b.status==='submitted')controls.append(review(b,'Approve hold','approve'),review(b,'Decline','decline'));
        if(['scheduled','live','approved'].includes(b.status))controls.append(review(b,'Stop booking','stop'));
      }else{
        if(b.status==='approved')controls.append(action(b,'Test pay '+quote(b),'test-pay'));
        if(['submitted','approved'].includes(b.status))controls.append(action(b,'Withdraw','cancel'));
      }
      const preview=h('canvas',{'aria-label':'Submitted design'});
      drawArtwork(preview,boards.get(b.placement)??{id:b.placement},{...b,enabled:true});
      return h('article.board.flight-card',b.hasImage?h('img',{src:'/api'+path+'/'+b.id+'/artwork',loading:'lazy',alt:b.headline}):preview,
        h('div.stack',h('strong',b.headline),h('small',b.merchant+' · '+name(b.placement)+' · '+(b.country?countryNames.of(b.country):'Worldwide')),
          h('span',date(b.startsAt)+' – '+date(Date.parse(b.endsAt)-1)+' UTC'),
          b.status==='approved'?h('small','Hold ends '+new Date(b.holdUntil).toUTCString()):null,
          b.note?h('p',b.note):null,controls),
        h('div.stack',h('b',statuses[b.status]),h('span',quote(b)),h('small',b.views.toLocaleString()+' session views')));
    }
    clear(mount,h('div.callout.warn','Advertising preview · Test payments only'),
      admin?rates(inventory.placements,listed,(button,slot,rate)=>act(button,path+'/rates/'+slot,{method:'PUT',body:{rate}},'Inventory updated.')):
        listed.length?compose(listed,(button,options)=>act(button,path,{...options,method:'POST'},'Sent to Studio for review.')):
          h('p.board','No ad spaces are available right now.'),
      h('div.flight-actions',h('h2',admin?'Booking review':'Your campaigns'),h('button.secondary',{onclick:e=>busy(e.currentTarget,reload).catch(()=>{})},'Refresh')),
      bookings.length?bookings.map(card):h('p.muted','No booking requests yet.'));
  };
  await reload();
}
