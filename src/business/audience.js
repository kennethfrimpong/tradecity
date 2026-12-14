import {api,clear,h} from './kit.js';
import {activityChart,pagination,rowLink,section,select,table} from './operations.js';
import geography from './country-map.json';
import regions from '../../commerce/src/regions.json';
import './audience.css';

const names=new Intl.DisplayNames(['en'],{type:'region',fallback:'none'});
const country=code=>code==='ZZ'?'Unknown':names.of(code)??code;
const number=value=>value?.toLocaleString('en-GB')??'—';
const day=ago=>new Date(Date.now()-ago*86400000).toISOString().slice(0,10);
const stamp=(value,time=false)=>new Date(value).toLocaleString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric',
  ...(time?{hour:'2-digit',minute:'2-digit',second:'2-digit'}:{})});
const labels={shopping:'Visited a shop',counter:'Opened a counter',dining:'Seated dining',friends:'Opened Friends',riding:'Rides',
  maze:'Hedge Maze',hunt:'City Hunter',oware:'Oware',ludo:'Ludo',chess:'Chess',dame:'Checkers',dominoes:'Dominoes',dots:'Dots and Boxes',
  'kite-calabash':'Kite & Calabash','eight-ball':'8-Ball Pool',golf:'Golf',kart:'Kart racing',bowling:'Bowling',pilolo:'Pilolo',
  hockey:'Air hockey',tennis:'Table tennis',football:'Foosball',hoops:'Free throw',darts:'Darts',beat:'Pulse',archery:'Archery',boat:'Speedboats'};
const metric=(label,value,sub)=>h('div.ops-metric',h('span.ops-metric-label',label),h('strong',number(value)),h('small',sub));
const toggle=(options,value,choose)=>h('div.ops-switch',options.map(([id,label])=>h('button',{type:'button','aria-pressed':String(id===value),onclick:()=>choose(id)},label)));
const svg=(tag,props)=>{
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(props))el.setAttribute(key,value);
  return el;
};

// Simplified Natural Earth 1:50m country outlines with proportional markers
// at label points. The list also includes small islands and unmapped codes.
export function countryMap(data,metric,selected,choose){
  const values=data.map(r=>({code:r.country,n:metric==='unique'?r.accounts+r.guests:metric==='active'?r.activeUsers:r.visits})).filter(r=>r.n)
    .sort((a,b)=>b.n-a.n||country(a.code).localeCompare(country(b.code)));
  const peak=values[0]?.n??1;
  const world=svg('svg',{viewBox:'0 0 1000 412','aria-hidden':true});
  const detail=h('output',selected?country(selected):'Select a country');
  const ranks=h('div.aud-ranks');
  const paths=new Map();
  for(const [code,[,,d]] of Object.entries(geography)){
    if(!d)continue;
    const path=svg('path',{d,'fill-rule':'evenodd'});
    paths.set(code,path);world.append(path);
  }
  for(const {code,n} of values){
    const [cx,cy]=geography[code]??[];
    const amount=Math.sqrt(n/peak);
    const text=country(code)+' · '+number(n);
    const row=h('button',{type:'button','aria-pressed':String(selected===code),onclick:()=>choose(code)},
      h('span',country(code)),h('b',number(n)),h('i',{style:'width:'+Math.max(1,n/peak*100)+'%'}));
    ranks.append(row);
    if(cx==null)continue;
    const dot=svg('circle',{cx,cy,r:4+13*amount});
    const path=paths.get(code);
    path?.style.setProperty('--share',Math.round(30+amount*70)+'%');
    for(const el of [path,dot].filter(Boolean)){
      el.classList.add('observed');
      if(selected===code)el.classList.add('chosen');
      el.addEventListener('click',()=>choose(code));
      el.addEventListener('pointerenter',()=>{detail.textContent=text;});
      const title=svg('title',{});title.textContent=text;el.append(title);
    }
    row.onfocus=row.onpointerenter=()=>{detail.textContent=text;dot.classList.add('hovered');};
    row.onblur=row.onpointerleave=()=>dot.classList.remove('hovered');
    world.append(dot);
  }
  if(!values.length)ranks.append(h('p.empty','No countries recorded for this selection.'));
  return h('div.aud-geo',h('div.aud-map',world,h('footer',detail,h('small','Map data · Natural Earth'))),ranks);
}

export async function audience(target){
  let period='7',from=day(6),to=day(0),region='',code='',kind='',mode='visits',visitor='',serial=0,logSerial=0;
  const controls=h('div.aud-controls'),report=h('div.aud-report'),log=h('div.aud-log');
  const read=body=>api('/admin/audience',{method:'POST',body,signal:AbortSignal.timeout(9000)});
  const filters=()=>({from,to,lifetime:period==='all',region:region||undefined,country:code||undefined,kind:kind||undefined});
  clear(target,controls,report,log);
  function choose(value){code=code===value?'':value;refresh();}
  function toolbar(){
    const field=(label,value,change)=>h('label',label,h('input',{type:'date',value,min:day(89),max:day(0),
      onchange:e=>{if(e.target.value)change(e.target.value);}}));
    clear(controls,
      select('Time period',period,[['1','Today'],['7','Last 7 days'],['30','Last 30 days'],['90','Last 90 days'],['all','All time'],['custom','Custom dates']],v=>{
        period=v;if(v!=='custom'){from=day(v==='all'?89:Number(v)-1);to=day(0);}refresh();
      }),
      ...(period==='custom'?[field('From',from,v=>{from=v;if(v>to)to=v;refresh();}),field('To',to,v=>{to=v;if(v<from)from=v;refresh();})]:[]),
      select('Region',region,[['','Worldwide'],...Object.keys(regions).map(r=>[r,r])],v=>{region=v;code='';refresh();}),
      select('Visitor type',kind,[['','All visitors'],['account','Signed in'],['guest','Guest browsers'],['unknown','Unidentified']],v=>{
        kind=v;if(v==='unknown')mode='visits';refresh();
      }),
      code?h('button.secondary',{onclick:()=>choose(code)},country(code)+' ×'):null,
      h('small',period==='all'?'All recorded history':stamp(from)+' – '+stamp(to)+' UTC'));
  }
  function changeMode(value){mode=value;visitor='';refresh();}
  async function renderLog(stack=[undefined]){
    const id=++logSerial;
    const grouped=mode!=='visits'&&!visitor;
    try{
      const {rows,next}=await read({...filters(),details:true,unique:grouped,activeOnly:mode==='active'&&!visitor||undefined,before:stack.at(-1),visitor:visitor||undefined});
      if(id!==logSerial)return;
      const list=rows.map(r=>{
        const label=r.name||({guest:'Guest',account:'Account',unknown:'Unidentified'})[r.kind];
        const name=r.kind==='unknown'?label:rowLink(label+' · '+r.visitor.slice(0,8).toUpperCase(),()=>{
          visitor=r.visitor;renderLog();
        });
        return [name,r.kind==='account'?'Signed in':r.kind==='guest'?'Guest':'Unknown',country(r.country),
          r.homepage?'Homepage':'Direct',r.confirmed?'Room activity':'City loaded',stamp(r.started,true),grouped?number(r.visits):stamp(r.lastSeen,true),r.activities.map(a=>labels[a]).join(', ')||'—'];
      });
      clear(log,section(visitor?'Visitor history':grouped?mode==='active'?'Active visitors':'Unique visitors':'Visit log',
        visitor?rowLink('Back to list',()=>{visitor='';renderLog();}):null,
        h('p.aud-note',(period==='all'?'Details cover the last 90 days. ':'')+(grouped?'Country and activity reflect the latest visit. ':'')+'Times in UTC. Last seen is the latest report received.'),
        table('Audience history',['Visitor','Type','Country','Entry','Stage',grouped?'Latest visit':'Entered',grouped?'Visits':'Last seen',grouped?'Latest activities':'Activities'],list,'No matching visits recorded.'),
        pagination({page:stack.length,hasNext:!!next},rows.length,page=>renderLog(page>stack.length?[...stack,next]:stack.slice(0,-1)))));
    }catch(error){if(id===logSerial)clear(log,h('p.empty',{role:'alert'},error.message));}
  }
  async function refresh(){
    const id=++serial;
    visitor='';logSerial++;toolbar();clear(log);report.setAttribute('aria-busy','true');
    try{
      const [data,health]=await Promise.all([read(filters()),fetch('/_ops/rooms',{cache:'no-store',signal:AbortSignal.timeout(3000)})
        .then(r=>r.ok?r.json():null).catch(()=>null)]);
      if(id!==serial)return;
      const {summary:s,countries,popular,totals}=data;
      const trend=[];
      if(period!=='all'&&from<to&&data.daily?.length){
        const points=new Map(data.daily.map(row=>[row.day,row]));
        for(let t=Date.parse(from);t<=Date.parse(to);t+=86400000){
          const day=new Date(t).toISOString().slice(0,10);
          trend.push(points.get(day)??{day,visits:0,visitors:0});
        }
      }
      const area=code?country(code):region||'Worldwide';
      const max=popular[0]?.visits||1;
      const bars=h('div.aud-bars',popular.map(r=>h('div',h('span',labels[r.activity]??r.activity),
        h('i',h('b',{style:'width:'+100*r.visits/max+'%'})),h('strong',number(r.visits)))));
      const switcher=kind!=='unknown'?toggle([['visits','Visits'],['unique','Unique visitors'],['active','Active']],mode,changeMode):null;
      const journey=data.journey;
      const reach=(label,value)=>h('div',h('small',label),h('strong',number(value)));
      const evidence=section('How far visitors got',h('small',period==='all'?'Entry paths · last 90 days':area),
        journey?h('div.aud-reach',reach('Homepage only',journey.homeOnly),reach('Setup only',journey.setupOnly),
          reach('Loading only',journey.loadingOnly),
          reach('City loaded',journey.rendered),reach('Direct to city',journey.direct),reach('Suspected bots',journey.suspected)):null,
        h('p.aud-note',number(s.confirmed)+(period==='all'?' visits with server activity all time. ':' visits with server activity. '),
          journey?number(journey.home)+' homepage visits. Direct arrivals are included in city loads. Suspected bots are excluded.':'Choose All visitors for homepage and loading counts.'),
        h('details.aud-note',h('summary','How these numbers work'),
          h('p','A city visit starts when the 3D scene is ready. Active means the room server observed movement or participation after three seconds. Shopping and local practice can happen without that signal.'),
          h('p','A guest browser is an estimate. Some browsers block reporting. Automated browser signals and known crawler names flag suspicious visits. Activity alone cannot prove someone is human.')));
      clear(report,
        h('div.ops-metrics.aud-summary',metric('City visits',s.visits,'Includes repeat entries'),metric('Unique visitors',s.accounts+s.guests,'Accounts + guest browsers'),
          metric('Active visitors',s.activeUsers,'Room activity observed'),
          metric('Signed in',s.accounts,'Distinct accounts'),metric('Guest browsers',s.guests,'Estimated from browser storage')),
        section(area,switcher,countryMap(countries,mode,code,choose),
          h('p.aud-note',s.unknown?number(s.unknown)+' unidentified visits excluded from unique counts. ':'',
            'Country is approximate. Visitors may use more than one browser or visit from multiple countries.')),
        evidence,
        h('div.aud-lower',section('What people do',h('small','Visits'),popular.length?bars:h('p.empty','No activities reported yet.'),
          h('p.aud-note','Each activity counts once per visit. A visit can include several activities.')),
          section('Worldwide',null,h('div.aud-facts',
            h('div','Connected now',h('strong',number(health?.players))),
            h('div','Registered accounts',h('strong',number(totals.registered))),
            h('div','Visitor records from',h('strong',totals.since?stamp(totals.since):'—')),
            h('div','Retained visit log from',h('strong',totals.logSince?stamp(totals.logSince):'—'))),
          h('p.aud-note','Earlier daily counts contribute to global unique totals. Country and activity history start with detailed reporting.'))));
      if(trend.length)report.append(activityChart(trend,'Daily visits · '+area,[['visits','Visits']]));
      await renderLog();
    }catch(error){if(id===serial)clear(report,h('p.empty',{role:'alert'},error.message));}
    finally{if(id===serial)report.removeAttribute('aria-busy');}
  }
  await refresh();
}
