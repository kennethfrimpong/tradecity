import { api, h, signInCard } from './business/kit.js';
import './world-votes.css';

const names = new Intl.DisplayNames(navigator.languages?.length?navigator.languages:['en'],{type:'region'});
const name=country=>names.of(country);
const flag=country=>String.fromCodePoint(...[...country].map(char=>127397+char.charCodeAt(0)));
let snapshot, requestedAt=0, pending;

function results(refresh=false){
  if(!refresh&&snapshot&&Date.now()-requestedAt<30000)return Promise.resolve(snapshot);
  pending??=api('/world-votes').then(state=>{
    snapshot=state;requestedAt=Date.now();return state;
  }).finally(()=>{pending=null;});
  return pending;
}

const featuredCountries=['GH','NG','GB'];
const featuredCount=3;

export function highlightedCountries(countries) {
  const leaders=countries.filter(item=>item.votes>0).slice().sort((a,b)=>b.votes-a.votes||a.country.localeCompare(b.country));
  const fillers=featuredCountries.filter(country=>!leaders.some(item=>item.country===country))
    .map(country=>({country,votes:0}));
  return [...leaders,...fillers].slice(0,featuredCount);
}

export function mountWorldMarquee(container) {
  if(!container)return;
  const track=container.querySelector('.world-marquee-track');
  const pause=container.querySelector('.world-marquee-toggle');
  const summary=container.querySelector('#world-marquee-summary');
  function paint(countries) {
    if(!container.isConnected)return;
    const featured=highlightedCountries(countries);
    const row=()=>h('span.world-marquee-group',featured.map(({country,votes})=>
      h('span.world-marquee-country',h('span',flag(country)),name(country),
        h('small',String(votes)))));
    track.replaceChildren(row(),row());
    summary.textContent=featured.map(({country,votes})=>name(country)+', '+votes+' '+(votes===1?'vote':'votes')).join('. ');
  }
  function toggle(paused) {
    container.dataset.paused=String(paused);
    pause.setAttribute('aria-label',paused?'Play country marquee':'Pause country marquee');
    pause.title=pause.getAttribute('aria-label');
    pause.textContent=paused?'▶':'Ⅱ';
  }
  toggle(false);
  pause.onclick=()=>toggle(container.dataset.paused!=='true');
  paint(snapshot?.countries??[]);
  void results().then(state=>paint(state.countries??[])).catch(()=>{});
}

export function showGlobalServer(dialog) {
  dialog.className='friends-dialog global-server-dialog';
  dialog.setAttribute('aria-labelledby','global-server-title');
  dialog.replaceChildren(h('header.player-panel-header',h('h2',{id:'global-server-title'},'Global server'),
    h('button.player-secondary',{type:'button',onclick:()=>dialog.close()},'Close')),
    h('div.friends-content',
      h('p','You’re on TradeCity’s shared Global server. Players from anywhere can join the same world.'),
      h('p','Country worlds are coming soon. See the leaderboard and help choose what opens next.'),
      h('button.district-primary',{type:'button',onclick:()=>showWorldVote(dialog)},'Explore new worlds')));
  if(!dialog.open)dialog.showModal();
}

export function showWorldVote(dialog){
  const main=h('div.friends-content');
  const status=h('p.friends-status',{role:'status'});
  dialog.className='friends-dialog world-vote-dialog';
  dialog.setAttribute('aria-labelledby','world-vote-title');
  dialog.replaceChildren(h('header.player-panel-header',h('h2',{id:'world-vote-title'},'New worlds'),
    h('button.player-secondary',{type:'button',onclick:()=>dialog.close()},'Close')),status,main);
  if(!dialog.open)dialog.showModal();
  const current=()=>dialog.open&&dialog.contains(main);

  function render(state){
    if(!current())return;
    const leaders=state.countries.filter(item=>item.votes>0);
    const total=leaders.reduce((count,item)=>count+item.votes,0);
    const chart=leaders.length?h('ol.world-vote-list',leaders.map(item=>h('li',
      h('span',{'aria-hidden':'true'},flag(item.country)),h('strong',name(item.country)),
      h('meter',{min:0,max:total,value:item.votes,'aria-label':'Share of votes'}),h('b',item.votes)))):h('p','No votes yet.');
    const heading=h('h3','Leaderboard');
    if(!state.open){main.replaceChildren(heading,chart,h('p','Voting opens with verified accounts.'));return;}
    if(!state.canVote){
      const signIn=h('button.district-primary',{type:'button',onclick:()=>{
        signInCard(main,{emailOnly:true,compact:true,title:'Verify your email',intro:'We’ll send a code. Each verified email gets one vote.',onSignedIn:()=>void load()});
        main.append(h('button.world-vote-back',{type:'button',onclick:()=>{render(state);main.querySelector('.district-primary')?.focus();}},'Back to leaderboard'));
      }},'Sign in to vote');
      main.replaceChildren(heading,chart,signIn);
      return;
    }
    const options=[...state.countries].sort((a,b)=>name(a.country).localeCompare(name(b.country)));
    const picker=h('select',{required:true,'aria-label':'Country'},options.map(item=>h('option',{
      value:item.country,selected:item.country===state.votedFor,
    },flag(item.country)+' '+name(item.country))));
    const submit=h('button.district-primary',{type:'submit'},state.votedFor?'Change vote':'Vote');
    const form=h('form.world-vote-form',{async onsubmit(event){
      event.preventDefault();submit.disabled=true;
      try{
        const saved=await api('/world-votes',{method:'PUT',body:{country:picker.value}});
        snapshot=saved;requestedAt=Date.now();
        if(current()){status.textContent='Vote saved for '+name(saved.votedFor)+'.';render(saved);}
      }catch(error){if(current())status.textContent=error.message;}
      finally{submit.disabled=false;}
    }},picker,submit);
    main.replaceChildren(heading,chart,form);
  }
  async function load(){
    if(!current())return;
    status.textContent='Loading…';
    try{const result=await results(true);if(current()){status.textContent='';render(result);}}
    catch{if(current())status.textContent='The leaderboard is temporarily unavailable.';}
  }
  void load();
}
