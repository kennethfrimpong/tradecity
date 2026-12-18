import cup from './assets/terrace-cup.svg';
import {characterPortrait} from './character-portraits.js';
import {uiIcon} from './ui-icons.js';
import './competition.css';
import {api,h} from './business/kit.js';
import {flag,countryName,countrySelect} from './rank-country.js';
import {fameScore} from './wall-of-fame-data.js';

export const rankedName=row=>[flag(row.country),row.names.join(' + ')].filter(Boolean).join(' ');
const movement=(rank,previous)=>!rank?'—':!previous||previous===rank?'#'+rank:
  '#'+rank+' '+(previous>rank?'↑':'↓')+Math.abs(previous-rank);

export function rankStats(board,rank,ranked,label){
  if(!ranked)return [['Practice','Leaderboard']];
  if(board?.unranked)return [['Unranked',board.placement?'Needs two signed-in players':'Sign in to rank']];
  if(board?.queued)return [['Sync pending',label]];
  if(board?.unavailable||board?.saved===false)return [['Unavailable',label]];
  if(!rank?.rank)return [[board?.saved===undefined?'Updating…':'—',label]];
  return [[movement(rank.rank,rank.before),label],...(rank.country&&rank.countryRank?
    [[movement(rank.countryRank,rank.priorCountryRank),flag(rank.country)+' '+countryName(rank.country)+' this week']]:[])];
}

export function rankButton(board,connected,openRanks,title='Weekly rankings'){
  const place=board?.placement;
  const country=place?.country;
  const metric=(name,n)=>h('span.table-metric',name,h('b',n?'#'+n:'—'));
  const status=!connected?'Connect to view rankings':!board?'Loading…':board.unavailable?'Standings unavailable':
    !place?'See who’s leading':null;
  return h('button.table-ranking',{type:'button',disabled:!connected,onclick:openRanks},
    h('img',{src:cup,alt:''}),h('span.table-ranking-copy',h('strong',title),
      status?h('span',status):h('span.table-metrics',metric('Worldwide',place.rank),
        country?metric(flag(country)+' '+countryName(country),place.countryRank):null)),
    uiIcon('chevron'));
}
export function gameSettings(settings){
  return settings.filter(Boolean).map(label=>{
    if(label.matches('.regional-rules'))return label;
    const icon=label.matches('.ludo-region')?'book':label.matches('.ludo-voice')?'volume':label.matches('.npc-difficulty')?'ranks':'clock';
    const select=label.querySelector('select');
    const title=label.firstChild;
    const text=h('span.table-setting',uiIcon(icon),title);
    label.prepend(text);
    const value=h('span.table-value');
    select.replaceWith(value);
    value.append(select);
    return label;
  });
}
function face(row){
  const src=characterPortrait(row.looks?.[0]);
  return src?h('img.rank-face',{src,alt:'',decoding:'async'}):
    h('span.rank-face',{'aria-hidden':'true'},row.names[0].slice(0,1).toUpperCase());
}

export function fullBoard(board){
  const options=board.rankedBoard?[['world','World'],['country','Country'],['friends','Friends'],['room','Room']]:
    [['world','World'],['room','Room']];
  const period=h('select',{'aria-label':'Ranking period'},[['week','This week'],['month','This month'],['all','All time']]
    .map(([value,name])=>h('option',{value},name)));
  const countries=countrySelect(board.placement?.country,'Choose country');
  let pending,scope='world',lastPeriod='week';
  const content=h('div.rank-content',{'aria-live':'polite'});
  const tabs=h('div.rank-scopes',{role:'group','aria-label':'Leaderboard'},
    options.map(([key,title])=>h('button',{type:'button',dataset:{scope:key},onclick:()=>{
      if(key==='room'){if(!period.disabled)lastPeriod=period.value;period.value='week';}
      else if(period.disabled)period.value=lastPeriod;
      scope=key;update();
    }},title)));
  tabs.style.setProperty('--scopes',String(options.length));
  const tools=h('div.rank-tools',h('span.rank-period',uiIcon('clock'),period),countries);
  const box=h('div.competition-list',tabs,tools,content);
  function show(rows,mine){
    const podium=rows.slice(0,3);
    const score=row=>fameScore(board.game,row);
    const stage=h('ol.rank-podium',{dataset:{count:podium.length}},podium.map((row,i)=>
      h('li',{dataset:{place:i+1}},h('div.rank-picture',face(row),h('b',String(i+1))),
        h('span.rank-name',{title:rankedName(row)},rankedName(row)),h('strong',score(row)))));
    const rest=h('ol.rank-rest',{start:4},rows.slice(3).map((row,i)=>
      h('li',h('b',String(i+4)),face(row),h('span.rank-name',rankedName(row)),h('strong',score(row)))));
    const status=!board.rankedBoard?'No result yet':!board.placement?'Sign in to earn a rank':scope==='country'&&countries.value!==board.placement.country?
      'Outside your country':board.mode==='multiplayer'?'Play with another signed-in player':'Finish a ranked game';
    content.replaceChildren(h('div.rank-mine',uiIcon('ranks'),h('span','Your rank'),h('b',{className:mine?'':'rank-invite'},mine?'#'+mine:status)),
      ...(rows.length?[stage,...(rows.length>3?[rest]:[])]:[h('div.rank-blank',uiIcon('flag'),h('strong','No scores yet'),
        h('span',scope==='friends'?'Play a match with a friend.':'Be the first to finish a ranked game.'))]));
  }
  async function update(){
    pending?.abort();
    for(const button of tabs.children)button.setAttribute('aria-pressed',String(button.dataset.scope===scope));
    countries.hidden=scope!=='country';
    period.disabled=scope==='room'||!board.rankedBoard;
    if(!board.rankedBoard&&scope==='world')return show(board.city,board.placement?.rank);
    if(period.disabled&&!board.unavailable)return show(board.room??[],board.placement?.roomRank);
    if(period.disabled){content.textContent='Room standings unavailable.';return;}
    if(!countries.hidden&&!countries.value){content.textContent='Choose a country to see its top players.';return;}
    if(!board.unavailable&&period.value==='week'){
      if(scope==='world')return show(board.city,board.placement?.rank);
      if(scope==='country'&&countries.value===board.placement?.country)return show(board.local,board.placement?.countryRank);
    }
    content.textContent='Loading standings…';
    pending=new AbortController();
    const {signal}=pending;
    const query=new URLSearchParams({game:board.game,mode:board.mode,scope,period:period.value});
    if(!countries.hidden)query.set('country',countries.value);
    const timer=setTimeout(()=>{if(!signal.aborted){pending.abort();content.textContent='Unable to load standings. Try again.';}},6000);
    try{
      const data=await api('/rankings?'+query,{signal});
      if(!signal.aborted)show(data.rows,data.me?.rank);
    }catch(err){if(!signal.aborted)content.textContent=err.status===403?'Sign in to see friends.':'Unable to load standings. Try again.';}
    finally{clearTimeout(timer);}
  }
  period.onchange=countries.onchange=update;
  update();
  return box;
}
