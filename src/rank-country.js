import {h} from './business/kit.js';
import regions from '../commerce/src/regions.json';

const names=new Intl.DisplayNames(['en'],{type:'region'});
const codes=[...new Set(Object.values(regions).flat())].sort((a,b)=>names.of(a).localeCompare(names.of(b)));
export const flag=code=>code&&codes.includes(code)?String.fromCodePoint(...[...code].map(c=>127397+c.charCodeAt(0))):'';
export const countryName=code=>flag(code)?names.of(code):'Worldwide';
export function countrySelect(current,empty='Worldwide only'){
  let suggested;
  try{suggested=new Intl.Locale(navigator.language).region;}catch{}
  const choice=code=>h('option',{value:code,selected:code===current},flag(code)+' '+names.of(code));
  return h('select',{'aria-label':'Country represented'},h('option',{value:''},empty),
    codes.includes(suggested)?h('optgroup',{label:'Suggested from language'},choice(suggested)):null,
    h('optgroup',{label:'Countries and regions'},codes.filter(c=>c!==suggested).map(choice)));
}
export function representationField(profile){
  const selected=countrySelect(profile?.teamCountry);
  const lock=profile?.countryChangeAt&&new Date(profile.countryChangeAt)>new Date();
  const share=h('input',{type:'checkbox',checked:!!profile?.flagPublic});
  selected.disabled=!!lock;
  const description=h('small');
  function sync(){
    share.parentNode.hidden=!selected.value;
    description.textContent=!selected.value?'':lock?'Change country on '+new Date(profile.countryChangeAt).toLocaleDateString()+'.':'Country locks for 90 days. Hide your flag anytime.';
    description.hidden=!description.textContent;
  }
  const element=h('div.rank-country',h('label','Leaderboard country · optional',selected),
    h('label.rank-share',share,'Show my flag and rank me here'),description);
  selected.onchange=()=>{share.checked=!!selected.value;sync();};
  sync();
  return {element,value(){
    const code=selected.value||null,visible=!!code&&share.checked;
    if(code===(profile?.teamCountry??null)&&visible===!!profile?.flagPublic)return;
    return {code,visible};
  }};
}
