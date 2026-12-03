import { analyticsPlacements } from '../ad-board-layout.js';
import { api,busy,clear,field,h,toast } from './kit.js';
import { section } from './operations.js';

const kinds={forest:'Forest and gold',indigo:'Indigo and ivory',clay:'Clay and sand'};

export async function adPlacements(target) {
  const [{placements},{entities}]=await Promise.all([api('/ad-placements'),api('/admin/engagement?days=7')]);
  const records=new Map(placements.map(row=>[row.id,row]));
  const impressions=new Map(entities.filter(row=>row.kind==='ad_impression').map(row=>[row.entity,row.count]));
  const friendly=new Map(analyticsPlacements.map(row=>[row.id,row.name]));
  const form=h('div');
  const picker=h('select',{'aria-label':'Ad placement',onchange:()=>render(picker.value)},placements.map(row=>
    h('option',{value:row.id},friendly.get(row.id)??row.id)));
  const render=id=>{
    const item=records.get(id);
    if(!item)return;
    const enabled=h('input',{type:'checkbox',checked:item.enabled});
    const headline=h('input',{value:item.headline,maxLength:48,placeholder:'Headline'});
    const byline=h('input',{value:item.byline,maxLength:76,placeholder:'Optional supporting line'});
    const palette=h('select',Object.entries(kinds).map(([value,label])=>h('option',{value,selected:value===item.palette},label)));
    const submit=h('button.primary',{type:'submit'},'Save placement');
    const entry=h('form.ad-placement-form',{onsubmit:event=>{
      event.preventDefault();
      void busy(submit,async ()=>{
        const {placement}=await api('/admin/ad-placements/'+encodeURIComponent(id),{method:'PUT',body:{
          enabled:enabled.checked,headline:headline.value,byline:byline.value,palette:palette.value,revision:item.revision,
        }});
        records.set(id,placement);
        if(picker.value===id)render(id);
        toast('Placement saved');
      }).catch(()=>{});
    }},
    h('p.ops-page-caption',`${(impressions.get(id)??0).toLocaleString()} impressions in the last seven days`),
    h('label',enabled,' Enable placement'),field('Headline',headline),field('Supporting line',byline),field('Palette',palette),
    h('p.ops-page-caption','Clear the headline to use the original artwork or leave the sponsorship slot empty.'),submit);
    clear(form,entry);
  };
  render(picker.value);
  clear(target,section('Ad inventory',field('Placement',picker),form));
}
