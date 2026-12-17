import {trafficTotals} from './traffic-totals.js';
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

const shopLabels={
  'nkuto-open':'Opened shop','nkuto-item':'Viewed a product','nkuto-bag':'Added to bag','nkuto-link':'Clicked store link',
  'wura-menu':'Opened ordering menu','wura-bag':'Added to order','wura-checkout':'Started checkout',
  'wura-demo-bag':'Added to test order','wura-demo-checkout':'Started test checkout'
};
const actionName=key=>(key.startsWith('nkuto-')?'Nkuto Haven':'Waakye Wura')+' · '+shopLabels[key];
const pct=(value,total)=>total?(100*value/total).toLocaleString('en-GB',{maximumFractionDigits:1})+'%':'—';

function entryReport({funnel:f,journey:j,retention:r,from,to},lifetime){
  const scope=lifetime?'Last 90 days':stamp(from)+(from===to?'':' – '+stamp(to));
  const help=h('details.aud-note',h('summary','How visits are counted'),
    h('p','Each homepage visit counts through the furthest stage reported. Direct arrivals skip the homepage. A missing step can mean a visitor left, lost connection or is still loading.'),
    h('p','Active means the room server observed movement or participation after three seconds. Some browsers block reporting. Browser automation signals and crawler names can miss bots or flag real people.'));
  const rows=f?[['Homepage',f.home],['Started entry',f.engaged],['Loading city',f.loads],['City ready',f.arrived],['Room activity',f.active]]:[];
  const flow=section('Homepage to active play',h('small',scope),
    f?.home?h('div.aud-flow',
      h('div.aud-lede',h('strong',pct(f.active,f.home)),h('span',number(f.active)+' of '+number(f.home)+' homepage visits reached active play')),
      rows.map(([name,n])=>h('div.aud-step',h('span',name),h('i',h('b',{style:'width:'+100*n/f.home+'%'})),h('strong',number(n)),h('small',pct(n,f.home))))):
      h('p.empty',f?'No homepage visits in this period.':'Select All visitors to include people who left before signing in or entering as guests.'),
    j?h('p.aud-note',number(j.direct)+' direct city arrivals and '+number(j.suspected)+' suspected automated sessions excluded from this chart.'):null,help);
  const fact=(label,n)=>h('div',h('span',label),h('b',number(n)),h('small',pct(n,r.visitors)));
  const returns=section('New and returning',h('small',scope),
    r.visitors?h('div.aud-return',
      h('div.aud-lede',h('strong',pct(r.returning,r.visitors)),h('span','of visitors had been here before this period')),
      h('div.aud-split',h('i',{style:'width:'+100*(r.visitors-r.returning)/r.visitors+'%'})),
      fact('First seen',r.visitors-r.returning),fact('Returning',r.returning),
      from!==to?fact('Visited on 2+ days',r.multipleDays):null):
      h('p.empty','No signed-in visitors or persistent guest browsers in this selection.'),
    h('p.aud-note','First seen uses worldwide history. A visitor can be new and still visit on several days in this period. Unidentified visits are excluded.'));
  const reach=(label,value)=>h('div',h('small',label),h('strong',number(value)));
  return [h('div.aud-lower',flow,returns),j?section('Where sessions stopped',h('small',scope),
    h('div.aud-reach',reach('Homepage only',j.homeOnly),reach('Setup only',j.setupOnly),reach('Loading only',j.loadingOnly),
      reach('City loaded',j.rendered),reach('Of those, direct',j.direct),reach('Suspected bots',j.suspected)),
    h('p.aud-note','Includes direct visits. Sessions in progress can still advance. Dates use the first report in UTC.')):null];
}

function shopReport(shops,drill,lifetime){
  const values=new Map(shops.map(r=>[r.activity,r.visits]));
  function store(title,keys,note){
    const peak=Math.max(1,...keys.map(key=>values.get(key)||0));
    return section(title,h('small','Visits'),
      h('div.aud-actions',keys.map(key=>{
        const count=values.get(key)||0;
        return h('button',{type:'button',disabled:!count,onclick:()=>drill(key)},
          h('span',shopLabels[key]),h('b',number(count)),h('span',{'aria-hidden':'true'},count?'↗':''),
          h('i',h('b',{style:'width:'+100*count/peak+'%'})));
      })),h('p.aud-note',note));
  }
  return [h('div.aud-lower.aud-shops',
    store('Nkuto Haven',['nkuto-open','nkuto-item','nkuto-bag','nkuto-link'],'Visitors can follow a product link without using the bag. Payment takes place on the merchant site.'),
    store('Waakye Wura',['wura-menu','wura-bag','wura-checkout','wura-demo-bag','wura-demo-checkout'],'In-game dining is excluded. Treat a friend can skip the bag. Test orders have no real charge.')),
    h('p.aud-note','Each action counts once per city visit. Select a row to see matching visits. These actions show shopping interest only. See Orders for payments.'+(lifetime?' Visit details cover the last 90 days.':''))];
}

function trafficPanel(data,health,scope,metricKey,setMetric,choose){
  const {from,to,region,code}=scope;
  const totals=trafficTotals(data.rows,health?.traffic,{from,to,countries:regions[region],selected:code});
  const {entries,joins,requests,rate,allowed,essential,peakPlayers,peakRooms,roomsOpened,enteredSince}=totals;
  const area=code?country(code):region||'Worldwide';
  const series=[['requests','Homepage requests']];
  if(joins!=null)series.push(['joins','Connections']);
  if(entries!=null)series.push(['entries','City entries']);
  const active=series.some(([key])=>key===metricKey)?metricKey:series[0][0];
  const world=!region&&!code;
  const mapRows=totals.geo.map(row=>({country:row.country,visits:row[active]}));
  const games=totals.games.map(r=>[labels[r.game]??r.game,number(r.started),number(r.finished)]);
  const results=[
    h('div.ops-metrics.aud-summary',metric('Homepage requests',requests,'Successful layout requests'),
      metric('Room connections',joins,'Includes reconnects'),
      metric('City entries',entries,'First position per connection'),
      ...(world?[metric('Peak players',joins==null?null:peakPlayers,'Simultaneous connections'),
        metric('Peak rooms',joins==null?null:peakRooms,joins==null?'Open at the same time':number(roomsOpened)+(roomsOpened===1?' room opened':' rooms opened'))]:[])),
    !health?.traffic?h('p.aud-note',{role:'status'},'Room statistics are unavailable. Refresh to retry.'):null,
    section(area,toggle(series,active,setMetric),countryMap(mapRows,'visits',code,choose),
      h('p.aud-note','Countries are approximate. Direct links can skip the homepage. Reloads, reconnects and some automated traffic can be counted.')),
    totals.daily.length>1?activityChart(totals.daily,'Daily traffic · '+area,series):null,
    world?h('div.aud-lower',
      section('Game rounds',h('small','Worldwide'),
        table('Online rounds',['Game','Started','Finished'],games,'No rounds reported for this period.'),
        h('p.aud-note','Each server-run round counts once, including online practice. Starts and finishes count on their own UTC dates. Device-only games are excluded.')),
      section('Analytics choices',h('small','Worldwide'),
        h('div.aud-consent',h('strong',rate==null?'—':rate+'%'),h('span','of saved choices allowed analytics')),
        h('div.aud-facts',h('div','Allow analytics',h('strong',number(allowed))),h('div','Essential only',h('strong',number(essential)))),
        h('p.aud-note','Counts new and changed choices. Unanswered prompts are excluded. Browser privacy signals can still block measurement.'))):
        h('p.aud-note','Clear geographic filters to see global peaks, game rounds and analytics choices.'),
    h('p.aud-note','New counters start with this release.'+(enteredSince&&enteredSince>from?' City entry coverage starts '+stamp(enteredSince)+'.':''))
  ];
  return results.filter(Boolean);
}

export async function audience(target,refreshButton){
  let page='traffic',action='',trafficMetric='entries';
  let period='7',from=day(6),to=day(0),region='',code='',kind='',mode='visits',visitor='',serial=0,logSerial=0;
  const controls=h('div.aud-controls'),report=h('div.aud-report'),log=h('div.aud-log');
  const read=body=>api('/admin/audience',{method:'POST',body,signal:AbortSignal.timeout(9000)});
  const filters=()=>({from,to,lifetime:period==='all',region:region||undefined,country:code||undefined,kind:kind||undefined});
  const views=h('div.aud-views',{role:'group','aria-label':'Audience reports'});
  const scope=h('p.aud-note',{role:'status'});
  const tabs=[['traffic','All traffic'],['overview','Opt-in audience'],['insights','Entry & returns'],['shops','Shopping'],['log','Visit log']];
  for(const [key,label] of tabs)views.append(h('button',{type:'button',dataset:{page:key},onclick:()=>navigate(key)},label));
  clear(target,views,scope,controls,report,log);
  function navigate(value,key=''){
    if(value==='traffic'&&period==='all')period='90';
    page=value;action=key;if(key)mode='visits';
    refresh();
    if(key)views.scrollIntoView({block:'nearest'});
  }
  refreshButton?.addEventListener('click',()=>{
    if(period!=='custom'){from=day(period==='all'?89:Number(period)-1);to=day(0);}
    refresh();
  });
  function choose(value){code=code===value?'':value;refresh();}
  function toolbar(){
    scope.textContent=page==='traffic'
      ?'Aggregate counts include people who decline analytics or skip the prompt. One person can account for several visits.'
      :'Optional analytics only. Individual visits, activities and returning visitors cover people who allowed measurement.';
    const field=(label,value,change)=>h('label',label,h('input',{type:'date',value,min:day(89),max:day(0),
      onchange:e=>{if(e.target.value)change(e.target.value);}}));
    clear(controls,
      select('Time period',period,[['1','Today'],['7','Last 7 days'],['30','Last 30 days'],['90','Last 90 days'],...(page==='traffic'?[]:[['all','All time']]),['custom','Custom dates']],v=>{
        period=v;if(v!=='custom'){from=day(v==='all'?89:Number(v)-1);to=day(0);}refresh();
      }),
      ...(period==='custom'?[field('From',from,v=>{from=v;if(v>to)to=v;refresh();}),field('To',to,v=>{to=v;if(v<from)from=v;refresh();})]:[]),
      select('Region',region,[['','Worldwide'],...Object.keys(regions).map(r=>[r,r])],v=>{region=v;code='';refresh();}),
      page==='traffic'?null:select('Visitor type',kind,[['','All visitors'],['account','Signed in'],['guest','Guest browsers'],['unknown','Unidentified']],v=>{
        kind=v;if(v==='unknown')mode='visits';refresh();
      }),
      code?h('button.secondary',{onclick:()=>choose(code)},country(code)+' ×'):null,
      h('small',period==='all'?(page==='insights'||page==='log'?'Last 90 days · UTC':'All recorded history'):
        stamp(from)+(from===to?'':' – '+stamp(to))+' UTC'));
  }
  function changeMode(value){mode=value;visitor='';refresh();}
  async function renderLog(stack=[undefined]){
    const id=++logSerial;
    const grouped=mode!=='visits'&&!visitor;
    try{
      const {rows,next}=await read({...filters(),details:true,unique:grouped,activeOnly:mode==='active'&&!visitor||undefined,before:stack.at(-1),visitor:visitor||undefined,action:action||undefined});
      if(id!==logSerial)return;
      const list=rows.map(r=>{
        const label=r.name||({guest:'Guest',account:'Account',unknown:'Unidentified'})[r.kind];
        const name=r.kind==='unknown'?label:rowLink(label+' · '+r.visitor.slice(0,8).toUpperCase(),()=>{
          visitor=r.visitor;renderLog();
        });
        return [name,r.kind==='account'?'Signed in':r.kind==='guest'?'Guest':'Unknown',country(r.country),
          r.homepage?'Homepage':'Direct',r.confirmed?'Room activity':'City loaded',stamp(r.started,true),grouped?number(r.visits):stamp(r.lastSeen,true),r.activities.map(a=>shopLabels[a]?actionName(a):labels[a]??a).join(', ')||'—'];
      });
      const headings=['Visitor','Type','Country','Entry','Stage',grouped?'Latest visit':'Entered',grouped?'Visits':'Last seen',grouped?'Latest activities':'Activities'];
      const history=table('Audience history',headings,list,'No matching visits recorded.');
      for(const row of history.querySelectorAll('tbody tr')){
        for(const cell of row.cells)cell.dataset.label=headings[cell.cellIndex];
      }
      clear(log,section(visitor?'Visitor history':grouped?mode==='active'?'Active visitors':'Unique visitors':'Visit log',
        visitor?rowLink('Back to list',()=>{visitor='';renderLog();}):null,
        action?h('div.aud-filter',rowLink('‹ Shopping',()=>navigate('shops')),h('strong',actionName(action)),
          rowLink('Clear filter',()=>navigate('log'))):null,
        h('p.aud-note',(period==='all'?'Details cover the last 90 days. ':'')+(grouped?'Country and activity reflect the latest visit. ':'')+'Times in UTC. Last seen is the latest report received.'),
        history,
        pagination({page:stack.length,hasNext:!!next},rows.length,page=>renderLog(page>stack.length?[...stack,next]:stack.slice(0,-1)))));
    }catch(error){if(id===logSerial)clear(log,h('p.empty',{role:'alert'},error.message));}
  }
  async function refresh(){
    const id=++serial;
    for(const button of views.children)button.setAttribute('aria-pressed',String(button.dataset.page===page));
    visitor='';logSerial++;toolbar();clear(log);report.setAttribute('aria-busy','true');
    const switcher=kind!=='unknown'?toggle([['visits','Visits'],['unique','Unique visitors'],['active','Active']],mode,changeMode):null;
    try{
      if(page==='log'){
        clear(report,switcher);
        await renderLog();
        return;
      }
      if(page==='insights'){
        const data=await read({...filters(),report:'insights'});
        if(id===serial)clear(report,entryReport(data,period==='all'));
        return;
      }
      const [data,health]=await Promise.all([read(page==='traffic'?{from,to,report:'traffic'}:{...filters(),report:'overview'}),page==='shops'?null:fetch('/_ops/rooms',{cache:'no-store',signal:AbortSignal.timeout(3000)})
        .then(r=>r.ok?r.json():null).catch(()=>null)]);
      if(id!==serial)return;
      if(page==='traffic'){
        function show(value){
          trafficMetric=value;
          clear(report,trafficPanel(data,health,{from,to,code,region},value,show,choose));
        }
        show(trafficMetric);
        return;
      }
      if(page==='shops'){
        clear(report,shopReport(data.shops??[],key=>navigate('log',key),period==='all'));
        return;
      }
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
      clear(report,
        h('div.ops-metrics.aud-summary',metric('City visits',s.visits,'Includes repeat entries'),metric('Unique visitors',s.accounts+s.guests,'Accounts + guest browsers'),
          metric('Active visitors',s.activeUsers,'Room activity observed'),
          metric('Signed in',s.accounts,'Distinct accounts'),metric('Guest browsers',s.guests,'Estimated from browser storage')),
        section(area,switcher,countryMap(countries,mode,code,choose),
          h('p.aud-note',s.unknown?number(s.unknown)+' unidentified visits excluded from unique counts. ':'',
            'Country is approximate. Visitors may use more than one browser or visit from multiple countries.')),

        h('div.aud-lower',section('What people do',h('small','Visits'),popular.length?bars:h('p.empty','No activities reported yet.'),
          h('p.aud-note','Each activity counts once per visit. A visit can include several activities.')),
          section('Worldwide · all accounts and connections',null,h('div.aud-facts',
            h('div','Connected now',h('strong',number(health?.players))),
            h('div','Registered accounts',h('strong',number(totals.registered))),
            h('div','Visitor records from',h('strong',totals.since?stamp(totals.since):'—')),
            h('div','Retained visit log from',h('strong',totals.logSince?stamp(totals.logSince):'—'))),
          h('p.aud-note','Earlier daily counts contribute to global unique totals. Country and activity history start with detailed reporting.'))));
      if(trend.length)report.append(activityChart(trend,'Daily visits · '+area,[['visits','Visits']]));
    }catch(error){if(id===serial)clear(report,h('p.empty',{role:'alert'},error.message));}
    finally{if(id===serial)report.removeAttribute('aria-busy');}
  }
  await refresh();
}
