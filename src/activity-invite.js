import { h } from './business/kit.js';
import { roomCodeLink } from './room-code.js';
import { uiIcon } from './ui-icons.js';

export function activityInvite(room, arrival, label, compact=false) {
  if(!room?.code)return h('p.rec-muted','Share the street invite from Room options.');
  const url=new URL(location.origin+location.pathname);
  for(const [key,value] of Object.entries({city:'tradecity',arrival,enter:'1'}))url.searchParams.set(key,value);
  if(arrival==='park-kart'||arrival.startsWith('park-bowling'))url.searchParams.set('play','1');
  const link=roomCodeLink(url,room.code);
  const field=h('input',{readOnly:true,hidden:true,value:link,'aria-label':label});
  const caption=compact?'Copy link':'Copy room invite';
  const status=h('span',{'aria-live':'polite'},caption);
  const button=h('button.rec-control',{type:'button',title:'Copy room invite',onclick:copy},
    uiIcon('link'),status);
  let reset;
  async function copy(){
    try {
      await navigator.clipboard.writeText(link);
      field.hidden=true;
      status.textContent='Copied';
      button.firstElementChild.replaceWith(uiIcon('check'));
      clearTimeout(reset);
      reset=setTimeout(()=>{
        status.textContent=caption;
        button.firstElementChild.replaceWith(uiIcon('link'));
      },2200);
    } catch {
      field.hidden=false;
      field.focus();
      field.select();
    }
  }
  return h('div.rec-share',button,field);
}
