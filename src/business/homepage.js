import library from '../../commerce/src/homepage-library.json';
import {api,busy,clear,field,h,toast} from './kit.js';
import spider from '../assets/hunters/stalk-spider.webp';
import './homepage.css';

const {cards,defaultLayout,backgrounds}=library;
const pictures=import.meta.glob('../assets/cities/home/*.webp',{eager:true,query:'?url',import:'default'});
const photo=key=>key==='nightweaver'?spider:pictures['../assets/cities/home/'+key+'.webp'];
const countries='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
const names=new Intl.DisplayNames(['en'],{type:'region'});
const country=id=>id==='world'?'Worldwide':names.of(id);
const button=(label,click,style='secondary')=>h('button.'+style,{type:'button',onclick:click},label);
function select(items,value,change){
  const el=h('select',{onchange:e=>change(e.target.value)},items.map(([id,name])=>h('option',{value:id},name)));
  el.value=value;return el;
}
const options=Object.entries(cards).map(([id,card])=>[id,card.name]);

export async function homepageEditor(target){
  const {editions}=await api('/admin/homepage');
  const rows=new Map(editions.map(row=>[row.audience,row]));
  let audience='world',layout,index,dirty,locked=false;
  const fallback=()=>audience==='world'?defaultLayout:rows.get('world')?.published??defaultLayout;
  function reset(data){index=0;layout=structuredClone(data);dirty=false;render();}
  function choose(id){
    if(dirty&&!confirm('Discard the unsaved changes to '+country(audience)+'?')){render();return;}
    audience=id;reset(rows.get(id)?.draft??fallback());
  }
  function change(){dirty=true;index=0;render();}
  function save(action,event){
    if(locked)return;
    locked=true;
    const scope=audience;
    const body={revision:rows.get(scope)?.revision??0,action,layout:action==='withdraw'?undefined:structuredClone(layout)};
    target.inert=true;
    busy(event.currentTarget,async()=>{
      const {edition}=await api('/admin/homepage/'+scope,{method:'PUT',body});
      rows.set(scope,edition);
      reset(edition.draft??fallback());
      toast(country(scope)+(action==='draft'?' draft saved':action==='publish'?' published':' now uses the default layout'));
    }).catch(()=>{}).finally(()=>{locked=false;target.inert=false;});
  }
  function render(){
    const row=rows.get(audience);
    const used=[...layout.lead,...layout.tiles];
    const invalid=new Set(used).size!==used.length?'Each destination needs its own slot.':layout.lead.length===1&&layout.tiles.includes('next')?'Add another feature or replace Next feature in the side tiles.':'';
    const countryOptions=[['world','Worldwide'],...countries.map(id=>[id,country(id)]).sort((a,b)=>a[1].localeCompare(b[1]))];
    const editor=h('section.ed-panel',
      field('Audience',select(countryOptions,audience,choose)),
      h('p.muted',row?.published?'Live since '+new Date(row.publishedAt).toLocaleString():audience==='world'?'Using the original homepage.':'Using the worldwide homepage.'),
      h('h3','Featured rotation'),
      layout.lead.map((key,i)=>h('div.ed-row',h('b',String(i+1)),select(options,key,id=>{layout.lead[i]=id;change();}),
        button('↑',()=>{if(i){layout.lead.splice(i,1);layout.lead.splice(i-1,0,key);change();}}),
        button('×',()=>{if(layout.lead.length>1){layout.lead.splice(i,1);change();}}))),
      layout.lead.length<5?button('+ Add feature',()=>{layout.lead.push(options.find(([id])=>!used.includes(id))[0]);change();}):null,
      h('div.ed-grid',field('Rotate every',select([6,9,12,15,20,25,30].map(s=>[s,s+' seconds']),layout.seconds,value=>{layout.seconds=Number(value);change();})),
        field('Background',select(Object.entries(backgrounds),layout.background,id=>{layout.background=id;change();}))),
      h('h3','Side tiles'),
      h('div.ed-grid',layout.tiles.map((key,i)=>field(['Top left','Top right','Bottom left','Bottom right'][i],
        select([['next','Next feature'],...options],key,id=>{layout.tiles[i]=id;change();})))));
    for(const [i,el] of [...editor.querySelectorAll('.ed-row')].entries()){
      el.querySelector('select').ariaLabel='Feature '+(i+1);
      const [up,remove]=el.querySelectorAll('button');
      up.ariaLabel='Move feature '+(i+1)+' up';up.disabled=!i;
      remove.ariaLabel='Remove feature '+(i+1);remove.disabled=layout.lead.length<=1;
    }
    const preview=h('div.ed-preview',{dataset:{theme:layout.background}});
    const slide=h('span');
    function paint(){
      const sequence=[layout.lead[index],...layout.tiles.map(id=>id==='next'?layout.lead[(index+1)%layout.lead.length]:id)];
      clear(preview,sequence.map((key,i)=>{
        const card=cards[key];
        return h('article',h('img',{alt:'',src:photo(card.photo)}),h('small',card.name),
          h('strong',i&&card.shipping?card.name:card.title),h('span',i&&card.shipping||card.cta));
      }));
      slide.textContent=(index+1)+' / '+layout.lead.length;
    }
    paint();
    const controls=h('div.actions',button('Save draft',e=>save('draft',e)),button('Publish to '+country(audience),e=>save('publish',e),'primary'));
    if(invalid)for(const b of controls.children)b.disabled=true;
    clear(target,h('div.ed-layout',editor,h('section.ed-panel.ed-proof',
      h('div.ed-row',h('h3','Layout preview'),slide,button('Next →',()=>{index=(index+1)%layout.lead.length;paint();})),
      preview,
      h('p.muted',{role:'status'},invalid||(dirty?'Unsaved changes':row?.draft?'Saved layout':'Default layout')),
      controls,
      h('div.actions',button('Reset editor',()=>reset(row?.published??fallback())),
        row?.published?button(audience==='world'?'Restore original homepage':'Use worldwide homepage',e=>{
          if(confirm('Withdraw the published layout for '+country(audience)+'? Your saved draft will remain.'))save('withdraw',e);
        }):null),
      h('h3','Saved audiences'),
      h('div.actions',[...new Set(['world',...rows.keys()])].map(id=>button(country(id)+' · '+(rows.get(id)?.published?'Live':rows.get(id)?.draft?'Draft':'Default'),()=>choose(id)))),
      h('p.muted','Country comes from the connection. Unknown locations use Worldwide. Changes take effect on the next page load.'))));
  }
  choose('world');
}
