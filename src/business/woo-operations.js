import {api,busy,clear,h} from './kit.js';
import {wooMoney} from '../woo-money.js';
import './woo-operations.css';

export async function connectorPanel(){
  const panel=h('div.connector-desk');
  let days=30,sequence=0;
  const button=(text,fn,cls='secondary')=>{
    const el=h('button.'+cls,{type:'button',onclick:()=>busy(el,fn).catch(()=>{})},text);
    return el;
  };
  const change=async(route,body)=>{await api('/admin/connector/'+route,{method:'POST',body});await refresh();};
  async function refresh(){
    const id=++sequence;
    const data=await api('/admin/connector/overview?days='+days);
    if(id!==sequence)return;
    const {shops,retired,latest,sha,summary,recent,audit}=data;
    const name=slot=>shops.find(s=>s.slot===slot)?.name||slot;
    const versions=[...new Set([latest,'legacy',...retired,...shops.map(s=>s.version)])];
    const controls=versions.map(version=>{
      const blocked=retired.includes(version),matches=shops.filter(s=>s.version===version);
      const label=version==='legacy'?'Unversioned · 1.1 and earlier':'v'+version;
      return h('div.connector-row',h('div',h('strong',label),h('small',matches.map(m=>m.name).join(', ')||'No stores')),
        h('span',{className:blocked?'connector-stop':''},blocked?'Retired':'Allowed'),
        button(blocked?'Restore':'Retire',async()=>{
          if(!confirm((blocked?'Restore access for ':'Block new checkouts and hide storefronts for ')+label+'? '+matches.length+' paired store(s) affected.'))return;
          await change('release',{version,retire:!blocked});
        }));
    });
    const settings=shops.map(s=>{
      const input=h('input',{type:'number',min:0,max:100,step:.01,value:s.bps/100,required:true,'aria-label':s.name+' commission percentage'});
      return h('div.connector-row',h('div',h('strong',s.name),h('small',s.synced?'Checked '+new Date(s.synced).toLocaleString():'Waiting for sync')),h('label',input,' %'),
        button('Set rate',async()=>{
          if(!input.reportValidity()||!confirm('Apply '+input.value+'% to future orders at '+s.name+'?'))return;
          await change('rate',{slot:s.slot,bps:Math.round(input.valueAsNumber*100)});
        }));
    });
    const period=h('select',{'aria-label':'Order period',onchange:e=>{days=Number(e.target.value);refresh().catch(()=>{});}},
      [7,30,90,0].map(n=>h('option',{value:n,selected:days===n},n?'Past '+n+' days':'All time')));
    const table=(labels,rows)=>h('div.connector-scroll',h('table',h('thead',h('tr',labels.map(l=>h('th',l)))),h('tbody',rows.map(row=>h('tr',row.map(value=>h('td',value)))))));
    const price=(s,k)=>wooMoney(Number(s[k]),s.currency);
    const report=h('section.board.stack',h('div.connector-title',h('h3','Store sales'),period),
      h('p.muted','By order date and store currency. Net sales include delivery and tax. Commission counts paid merchandise after refunds. Settlement happens separately.'),
      summary.length?table(['Store','Orders','Paid','Net sales','Refunded','Accrued'],summary.map(s=>[name(s.slot),s.orders,s.paid,price(s,'net'),price(s,'refunds'),price(s,'commission')])):
        h('p','No WooCommerce orders in this period.'),
      recent.length?h('details',h('summary','Latest orders · '+recent.length),table(['Date','Store','Order','Method','Status','Total','Refund','Rate','Commission'],
        recent.map(s=>[new Date(s.placed).toLocaleDateString(),name(s.slot),'#'+s.id,s.method,s.state,price(s,'gross'),price(s,'refunded'),s.bps/100+'%',price(s,'fee')]))):null,
      h('details',h('summary','Commission rates'),h('p','Rate changes affect new orders only. Set a rate agreed with each store.'),settings));
    const releases=h('section.board.stack',h('div.connector-title',h('h3','Private releases'),
      sha&&!retired.includes(latest)?h('a.primary',{href:'/api/admin/connector/download',download:'tradecity-commerce-'+latest+'.zip'},'Download v'+latest):h('strong','Download disabled')),
      h('p.muted','Send the verified ZIP privately. Clients update through Plugins → Add Plugin → Upload → Replace current. Blocked stores can still sync to report an upgrade.'),
      sha?h('small.connector-sha','SHA-256 · '+sha):null,controls,
      h('details',h('summary','Emergency store controls'),
        h('p','Isolation stops new checkouts and sync even if the reported version changes. Revoke compromised credentials before reconnecting.'),
        shops.map(s=>h('div.connector-row',h('strong',s.name),button(s.isolated?'Reconnect':'Isolate',async()=>{
          if(confirm((s.isolated?'Re-enable this connection for ':'Suspend all new orders and sync for ')+s.name+'?'))
            await change('isolation',{slot:s.slot,isolate:!s.isolated});
        })))),
      h('details',h('summary','Recent changes'),audit.map(a=>h('p.connector-sha',new Date(a.at).toLocaleString()+' · '+a.action+' · '+a.detail))));
    clear(panel,report,releases);
  }
  try{await refresh();}catch(e){if(e.status!==403)panel.append(h('p',{role:'alert'},'Could not load connector controls. Refresh to retry.'));}
  return panel;
}
