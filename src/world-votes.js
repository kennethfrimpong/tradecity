import { api, h, signInCard } from './business/kit.js';
import './world-votes.css';

const names = new Intl.DisplayNames(navigator.languages?.length?navigator.languages:['en'],{type:'region'});
const name=country=>names.of(country);
const flag=country=>String.fromCodePoint(...[...country].map(char=>127397+char.charCodeAt(0)));
let timer, snapshot, requestedAt=0, pending;

function results(refresh=false){
  if(!refresh&&snapshot&&Date.now()-requestedAt<30000)return Promise.resolve(snapshot);
  pending??=api('/world-votes').then(state=>{
    snapshot=state;requestedAt=Date.now();return state;
  }).finally(()=>{pending=null;});
  return pending;
}

export const worldLayouts=[
  {id:'flagline',label:'Flagline'},
  {id:'spotlight',label:'Spotlight'},
  {id:'arrival-board',label:'Arrival Board'},
];
const sampleLeaders=[{country:'GH',votes:142},{country:'NG',votes:96},{country:'GB',votes:63}];
const countryFlag=country=>h('span.world-flag',{'aria-hidden':'true'},flag(country));

export function mountWorldPicker(button,layout) {
  clearInterval(timer);
  if(!button||!layout)return;
  const slot=button.querySelector('.world-ticker-slot');
  if(!slot)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let next=0,previous;
  function spotlight(){
    if(!button.isConnected||document.hidden)return;
    const rank=next++%sampleLeaders.length, item=sampleLeaders[rank];
    const card=h('span.world-spotlight-card',countryFlag(item.country),
      h('strong',name(item.country)),h('small',item.votes+' votes'),h('span.world-rank','#'+(rank+1)));
    if(previous&&!reduced.matches){
      previous.classList.remove('is-in');previous.classList.add('is-out');card.classList.add('is-in');
      slot.replaceChildren(previous,card);
    }else slot.replaceChildren(card);
    previous=card;
  }
  if(layout==='spotlight'){
    spotlight();
    if(!reduced.matches)timer=setInterval(spotlight,3600);
  }else if(layout==='flagline'){
    slot.replaceChildren(...sampleLeaders.map(({country,votes})=>
      h('span.world-flag-card',countryFlag(country),h('strong',name(country)),h('small',votes))));
  }else{
    slot.replaceChildren(...sampleLeaders.slice(0,2).map(({country,votes},index)=>
      h('span.world-score-row',h('span.world-rank',index+1),countryFlag(country),
        h('strong',name(country)),h('i.world-score-bar',{style:'--score:'+(votes/sampleLeaders[0].votes*100)+'%'}),h('small',votes))));
  }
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
  dialog.className='friends-dialog';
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
        signInCard(main,{emailOnly:true,title:'Verify your email',intro:'One vote per verified email address.',onSignedIn:()=>void load()});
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
