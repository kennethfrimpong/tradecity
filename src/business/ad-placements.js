import { analyticsPlacements } from '../ad-board-layout.js';
import { artworkUrl, aspectFor, drawArtwork, hasCreative } from '../ad-artwork.js';
import { api,busy,clear,field,h,toast } from './kit.js';
import './ad-placements.css';

const kinds={forest:'Forest and gold',indigo:'Indigo and ivory',clay:'Clay and sand'};
const status=item=>!item.enabled?'Paused':item.endsAt&&Date.parse(item.endsAt)<=Date.now()?'Ended':
  item.startsAt&&Date.parse(item.startsAt)>Date.now()?'Scheduled':hasCreative(item)?'Live':'Default';
const number=n=>n.toLocaleString();
const formats=[['all','All formats'],['wide','Billboards'],['portrait','Lightboxes'],['game','Game sponsors']];
const format=board=>!board.width?'game':aspectFor(board)<1?'portrait':'wide';

export async function adPlacements(target) {
  const [{placements},stats]=await Promise.all([api('/admin/ad-placements'),api('/admin/engagement?days=7').catch(()=>null)]);
  const records=new Map(placements.map(row=>[row.id,row]));
  const views=new Map(stats?.entities.filter(row=>row.kind==='ad_impression').map(row=>[row.entity,row.count]));
  const inventory=analyticsPlacements.filter(board=>records.has(board.id));
  if(!inventory.length)return clear(target,h('p.empty','No placements available.'));
  const count=id=>stats?number(views.get(id)??0):'—';
  const list=h('div.ad-list'), summary=h('div.ad-overview'), editor=h('div.ad-editor.ops-panel');
  const search=h('input',{type:'search',placeholder:'Find a location', 'aria-label':'Search placements',oninput:refresh});
  const filter=h('select',{'aria-label':'Placement format',onchange:refresh},formats.map(([value,label])=>h('option',{value},label)));
  let selected=inventory[0],dirty=false,saving=false;

  function refresh(){
    const rows=[...records.values()];
    const metric=(caption,value)=>h('div',h('span',caption),h('strong',value));
    clear(summary,metric('Placements',rows.length),metric('Live campaigns',rows.filter(i=>status(i)==='Live').length),
      metric('Paused',rows.filter(i=>!i.enabled).length),metric('Impressions · 7 days',stats?number(rows.reduce((n,r)=>n+(views.get(r.id)??0),0)):'—'));
    const matches=inventory.filter(b=>(filter.value==='all'||format(b)===filter.value)&&
      (b.name+' '+b.id+' '+records.get(b.id).headline).toLowerCase().includes(search.value.trim().toLowerCase()));
    const scroll=list.scrollTop;
    clear(list,...matches.map(board=>{
      const item=records.get(board.id);
      return h('button',{type:'button','aria-pressed':String(board===selected),onclick(){
        if(saving||board===selected||(dirty&&!confirm('Discard your unsaved changes?')))return;
        selected=board;render();refresh();
        if(matchMedia('(max-width: 760px)').matches)editor.scrollIntoView({block:'start'});
      }},h('span',h('strong',board.name),h('small',status(item)+' · '+(item.hasImage?'Artwork':item.headline||board.creative||'House design'))),
      h('span.ad-count',{title:'Impressions over seven days'},count(item.id)));
    }));
    if(!matches.length)list.append(h('p.empty','No matching placements'));
    list.scrollTop=scroll;
  }

  function render(){
    dirty=false;
    const board=selected,item=records.get(board.id),ratio=aspectFor(board);
    const w=Math.round(1200*Math.min(1,ratio)),height=Math.round(1200/Math.max(1,ratio));
    const canvas=h('canvas',{'aria-label':'Artwork preview',role:'img'});
    const enabled=h('input',{type:'checkbox',checked:item.enabled});
    const dateField=value=>h('input',{type:'datetime-local',value:value?value.slice(0,16):''});
    const start=dateField(item.startsAt),end=dateField(item.endsAt);
    const utc=input=>input.value?new Date(input.value+'Z').toISOString():null;
    const countries=h('input',{value:(item.countries??[]).join(', '),placeholder:'Worldwide',maxLength:1000});
    const headline=h('input',{value:item.headline,maxLength:48,placeholder:'Brand or headline'});
    const byline=h('input',{value:item.byline,maxLength:76,placeholder:'Optional supporting line'});
    const palette=h('select',Object.entries(kinds).map(([value,label])=>h('option',{value,selected:value===item.palette},label)));
    const state=h('span.ad-state'),note=h('small',{role:'status'}),error=h('p.ad-error',{role:'alert'});
    const submit=h('button.primary',{type:'submit'},'Save placement');
    const reset=h('button.secondary',{type:'button',onclick:render},'Reset');
    const input=h('input',{type:'file',accept:'image/jpeg,image/png,image/webp','aria-label':'Upload artwork',onchange(){load(input.files[0]);}});
    const remove=h('button.secondary',{type:'button',onclick(){input.value='';file=image=null;loading=false;serial++;error.textContent='';update();}},'Remove image');
    let file=null,image=null,loading=false,serial=0;
    const data=()=>({startsAt:utc(start),endsAt:utc(end),countries:countries.value.trim().toUpperCase().split(/[,\s]+/).filter(Boolean),enabled:enabled.checked,headline:headline.value.trim(),byline:byline.value.trim(),palette:palette.value,
      revision:item.revision,removeImage:item.hasImage&&!image});
    function update(changed=true){
      dirty ||= changed;
      const draft={...data(),hasImage:Boolean(image)};
      const isArt=Boolean(image);
      remove.hidden=!isArt;
      byline.disabled=isArt;
      submit.disabled=loading||!dirty;
      reset.disabled=!dirty;
      state.textContent=!draft.enabled?'Paused':dirty?'Unsaved preview':status(item);
      note.textContent=isArt&&board.id.startsWith('ludo-')?'Square centre crop. Keep text near the top or bottom, clear of the playing pieces.':isArt?'The image fills as much space as possible without cropping. The headline is fallback text.':
        draft.headline?'Text design':'No custom ad. The original board or empty sponsor slot will return.';
      drawArtwork(canvas,board,{...draft,enabled:true},image);
      canvas.hidden=!isArt&&!draft.headline&&!board.width;
    }
    async function load(source){
      if(!source)return;
      error.textContent='';
      const local=source instanceof File;
      if(local&&(source.size>2*1024*1024||!['image/png','image/jpeg','image/webp'].includes(source.type))){
        input.value='';error.textContent='Choose a JPEG, PNG or WebP up to 2 MB.';return;
      }
      const token=++serial,preview=new Image();
      loading=true;submit.disabled=true;
      preview.src=local?URL.createObjectURL(source):source;
      try {
        await preview.decode();
        if(token!==serial)return;
        if(preview.naturalWidth*preview.naturalHeight>16e6)throw Error();
        file=local?source:null;image=preview;
        dirty ||= local;
      } catch {
        if(token===serial){
          if(!local)image=preview; // Retain saved artwork even if the preview failed.
          error.textContent=local?'Cannot read this image. Use a still image up to 16 megapixels.':'Saved artwork could not load. Retry or replace it.';
        }
      } finally {
        if(local)URL.revokeObjectURL(preview.src);
        if(token===serial){loading=false;update(false);}
      }
    }
    const drop=h('div.ad-upload',{ondragover:e=>e.preventDefault(),ondrop:e=>{
      e.preventDefault();if(!saving)load(e.dataTransfer.files[0]);
    }},field('Upload or drop artwork',input,'JPEG, PNG or WebP · 2 MB max'),remove);
    const fields=h('fieldset',drop,error,field('Countries',countries,'Leave blank for worldwide, or enter country codes such as GH, NG, GB.'),h('div.grid2',field('Starts · UTC',start,'Blank starts immediately.'),field('Ends · UTC',end,'Blank runs until paused.')),field('Headline',headline),field('Supporting line',byline),field('Palette',palette),
      h('label.ad-toggle',enabled,' Show in game'),h('div.ad-actions',reset,submit));
    const form=h('form',{oninput:e=>{if(e.target!==input)update();},onsubmit:async event=>{
      event.preventDefault();
      if(saving||loading||!dirty)return;
      saving=fields.disabled=true;
      try{
        const body=data();
        if(body.startsAt&&body.endsAt&&body.endsAt<=body.startsAt)throw Error('Choose an end after the start.');
        let form;
        if(file){form=new FormData();form.set('creative',JSON.stringify(body));form.set('image',file);}
        const {placement}=await busy(submit,()=>api('/admin/ad-placements/'+encodeURIComponent(item.id),
          {method:'PUT',...(form?{form}:{body})}));
        records.set(item.id,placement);
        render();refresh();toast(placement.enabled?'Placement saved. Games refresh within a few minutes.':'Placement paused.');
      }catch(e){error.textContent=e.message;}
      finally{saving=fields.disabled=false;}
    }},fields);
    clear(editor,h('header.ops-panel-head',h('h2',board.name),state),
      h('div.ad-workspace',h('div.ad-proof',h('div.ad-stage',canvas,h('span','No sponsor')),h('strong',w+' × '+height+' px recommended'),
      h('small',count(board.id)+' session views in 7 days · all versions'),
      h('small','Current artwork · '+((stats?.campaigns??[]).filter(r=>r.entity===item.id&&r.revision===item.revision)
        .map(r=>r.country+' '+number(r.views)).join(' · ')||'No views yet')),note),form));
    update(false);
    if(item.hasImage)void load(artworkUrl(item));
  }
  clear(target,summary,h('div.ad-layout',h('div.ops-panel.ad-inventory',h('header.ops-panel-head',h('h2','Placements')),
    h('div.ad-filters',search,filter),list),editor));
  render();refresh();
}
