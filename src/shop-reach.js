import { h } from './business/kit.js';
import './shop-reach.css';

export function shopReach(area) {
  if(area?.scope==='global')return { scope:'global', label:'Global', detail:'International shipping', color:'#15554d' };
  const name=area?.name?.trim();
  if(!name || (area.scope!=='country'&&area.scope!=='city'))return null;
  return { scope:area.scope, label:name, detail:area.scope==='city'?'City only':'Country only', color:'#323055' };
}

export function shopReachBadge(area) {
  const reach=shopReach(area);
  return reach ? h('span.shop-reach',{dataset:{scope:reach.scope},title:reach.detail},
    reach.scope==='global' ? 'Global' : reach.label+' only') : null;
}
