import {ruleArt} from './board-rule-art.js';
import {h,api} from './business/kit.js';
import {ludoFlags} from './terrace-rules.js';
import './board-stage.css';

export const countries={GH:'Ghana',NG:'Nigeria'};
const ink={
 focus:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 table:'M2 5h20v14H2zM10 5v14M5 10h2m-2 4h2',
 adjust:'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zm6 10h4v4h-4z'
};
const icon=name=>h('span.rule-symbol',{'aria-hidden':'true',innerHTML:ruleArt[name]??'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="'+ink[name]+'"/></svg>'});
export function enamel(code){
  return h('span.rule-enamel',{'aria-hidden':'true',dataset:{code}},code==='custom'?icon('adjust'):null);
}
const toggles=[['side','Sidekick'],['back','Backkick'],['stars','Safe stars'],['bank','Capture to home']];
const tips={
  race:'When time runs out, the most pieces home wins. If tied, add the spaces of your pieces still on the board. The starting square counts as one. Equal totals mean a draw.',
  die:'Roll one die. A six can bring a piece out of the yard.',
  pair:'Roll two dice. Play both when possible, on the same piece or different ones. A six can bring a piece out.',
  six:'Roll again after a six, even when you cannot move.',
  double:'Only a pair of sixes earns another roll.',
  limit:'Roll three sixes in a row and your turn ends immediately. You lose the third move.',
  side:'If you pass a lone rival across the lane, you can take their spot instead of finishing your forward move.',
  back:'Move backwards by the exact roll to take a lone rival on the shared track.',
  stars:'A piece on a starred square cannot be captured.',
  bank:'When you capture a rival, your attacking piece goes straight home.',
  wall:'Two or more of your pieces together block rivals from passing or capturing them.',
  target:'Roll exactly the number of spaces left to move a piece home.',
  timer:'Start with ten minutes each. Each move adds five seconds to your clock.',
  mate:'Win by attacking the king when there is no legal escape.',
  castle:'Move your king two squares toward an unmoved rook. Neither piece can have moved, the path must be empty and the king cannot start in, cross or land in check.',
  passant:'When an enemy pawn advances two squares beside your pawn, you can capture it as if it moved one square. Only your very next move qualifies.',
  pawn:'Reach the far rank with a pawn to turn it into a queen, rook, bishop or knight.',
  seed:'Empty one of your pits and drop one seed into each following pit.',
  feed:'When the other row is empty, make a move that feeds it if you can.',
  harvest:'Finish with two or three seeds in an opposing pit to take them and any qualifying pits immediately behind it. You cannot empty the entire opposing row.',
  diagonal:'Move along the diagonals. Men can jump backwards to capture.',
  chain:'When several capture routes are possible, take one that captures the most pieces.',
  crown:'Reach the far row to make a king. Kings can travel along the diagonals.',
  domino:'Match the number of pips at either open end.',
  square:'Complete the fourth side of a box to claim it and draw again.'
};
function items(game,state){
  if(game==='ludo'){
    const pair=state.region==='NG',flags=ludoFlags(state);
    return [pair?['pair','Two dice']:['die','One die'],pair?['double','Double six repeats']:['six','Six repeats'],
      ...(!pair?[['limit','Third six forfeits']]:[]),...toggles.filter(([k])=>flags[k]),['wall','Stacks block'],['target','Exact finish'],
      ...(state.minutes?[['race',state.minutes+' min limit']]:[])];
  }
  return ({
    chess:[...(state.clock?[['timer','10 min + 5 sec']]:[]),['mate','Checkmate'],['castle','Castling'],['passant','En passant'],['pawn','Promotion']],
    oware:[['seed','Sow seeds'],['feed','Feed rival'],['harvest','Capture 2 or 3']],
    dame:[['diagonal','Diagonal moves'],['chain','Longest capture'],['crown','Crowning']],
    dominoes:[['domino','Match ends']],dots:[['square','Close boxes']]
  })[game]??[];
}
function explain(button,key,title){
  const host=button.closest('.board-laws');
  const card=h('dialog.rule-note',{'aria-label':title},icon(key),h('strong',title),h('p',tips[key]),
    h('button',{type:'button',onclick:()=>card.close()},'Got it'));
  host.append(card);
  card.onclose=()=>card.remove();
  card.showModal();
}
export function ruleStrip(game,state){
  const entries=items(game,state);
  if(!entries.length)return null;
  const name=state.preset?state.preset.name+' · Unranked':countries[state.region??'GH'];
  return h('div.board-laws',h('b',game==='ludo'?[enamel(state.preset?'custom':state.region??'GH'),name]:'Rules'),
    entries.map(([symbol,label])=>h('button.rule-info',{type:'button','aria-haspopup':'dialog',dataset:{rule:symbol},
      onclick:e=>explain(e.currentTarget,symbol,label)},icon(symbol),label)));
}
export function boardView(dialog,game){
  const eligible=dialog.dataset.tableView==='true'&&['ludo','chess','oware','dame','dominoes','dots'].includes(game);
  if(!eligible){delete dialog.dataset.boardMode;return null;}
  if(!dialog.dataset.boardMode){
    try{if(localStorage.getItem('tc.board.mode')==='focus')dialog.dataset.boardMode='focus';}catch{}
    dialog.dataset.boardMode||='table';
  }
  function refresh(){
    const focus=dialog.dataset.boardMode==='focus';
    toggle.replaceChildren(icon(focus?'table':'focus'),h('span',focus?'Table view':'Focus'));
    toggle.title=focus?'Show players at the table':'Focus on the board';
    toggle.setAttribute('aria-label',toggle.title);
  }
  const toggle=h('button.board-toggle',{type:'button',onclick:()=>{
    dialog.dataset.boardMode=dialog.dataset.boardMode==='focus'?'table':'focus';
    try{localStorage.setItem('tc.board.mode',dialog.dataset.boardMode);}catch{}
    dialog.scrollTop=0;refresh();
  }});
  refresh();return toggle;
}
const button=(text,onclick)=>h('button',{type:'button',onclick},text);
function flags(current,locked,select){
  return Object.entries(countries).map(([code,label])=>h('button',{type:'button',disabled:locked,
    'aria-pressed':String(code===current),onclick:()=>select(code)},enamel(code),label));
}
export function regionOptions(state,locked,select){
  const custom=state.preset;
  const row=h('div.rule-flags',{'aria-label':'House rules',role:'group'},
    flags(custom?null:state.region??'GH',locked,select),
    h('button',{type:'button',disabled:locked,'aria-pressed':String(!!custom),onclick:()=>library(state,select)},enamel('custom'),'Custom'));
  return h('section.regional-rules',h('strong','House rules'),row,ruleStrip('ludo',state));
}
function library(state,select){
  const body=h('div.rule-library'),status=h('p',{role:'status'},'Checking your membership…');
  const modal=h('dialog.rule-editor',{'aria-label':'Ludo setups'},h('header',h('strong','Custom Ludo'),button('Close',()=>modal.close())),body,status);
  document.body.append(modal);modal.onclose=()=>modal.remove();modal.showModal();
  const post=(type,args)=>api('/house-rules/'+type,{method:'POST',body:args});
  let busy=false;
  async function task(work){
    if(busy)return;
    busy=true;status.textContent='';
    try{await work();}catch(e){status.textContent=e.status===400?'Check the name or 12-character code.':e.message;}finally{busy=false;}
  }
  const use=entry=>task(async()=>{
    const ticket=await post('select',{code:entry.code});
    if(!modal.open)return;
    modal.close();select(ticket.preset.region,ticket);
  });
  function editor(){
    const name=h('input',{placeholder:'Friday night',maxLength:24,required:true,minLength:2});
    const settings={region:state.region??'GH',...Object.fromEntries(toggles.map(([key])=>[key,ludoFlags(state)[key]]))};
    const dice=h('div.rule-flags');
    function draw(){dice.replaceChildren(...['GH','NG'].map(code=>h('button',{type:'button','aria-pressed':String(code===settings.region),
      onclick:()=>{settings.region=code;draw();}},icon(code==='GH'?'die':'pair'),code==='GH'?'One die':'Two dice')));}
    draw();
    body.replaceChildren(h('form',{onsubmit:e=>{e.preventDefault();task(async()=>{
      await post('save',{name:name.value,settings});await list();status.textContent='Saved. Select your setup to play.';
    });}},h('label','Setup name',name),dice,
      toggles.map(([key,text])=>h('label.rule-switch',icon(key),key==='bank'?'Capturing piece goes home':text,h('input',{type:'checkbox',checked:settings[key],onchange:e=>settings[key]=e.target.checked}))),
      h('button',{type:'submit'},'Save setup'),button('Cancel',()=>task(list))));
    name.focus();
  }
  async function list(){
    const {presets}=await api('/house-rules/mine');
    const code=h('input',{placeholder:'12-character code',maxLength:14,'aria-label':'Setup code',required:true});
    body.replaceChildren(h('p','Friends can join free. Custom matches are unranked.'),
      button('New setup',editor),h('form.rule-import',{onsubmit:e=>{e.preventDefault();task(async()=>{
        await post('save',{code:code.value.replace(/[- ]/g,'')});await list();status.textContent='Imported to your library.';
      });}},code,h('button',{type:'submit'},'Import')),
      ...presets.map(entry=>h('article',ruleStrip('ludo',{region:entry.settings.region,preset:{name:entry.name,...entry.settings}}),
        h('code',entry.code),h('div.rule-actions',button('Use setup',()=>use(entry)),button('Copy code',async()=>{
          try{await navigator.clipboard.writeText(entry.code);status.textContent='Copied.';}catch{status.textContent='Share this code · '+entry.code;}
        }),button('Remove',e=>{const b=e.currentTarget;if(b.textContent==='Confirm')task(async()=>{await post('remove',{code:entry.code});await list();});
          else b.textContent='Confirm';})))));
  }
  list().then(()=>status.textContent='').catch(e=>{
    status.textContent=[401,403].includes(e.status)?'Create, save and import setups with Clubhouse. You can join a friend’s custom table for free.':'Couldn’t load your setups. Try again.';
    body.replaceChildren(h('div.rule-preview',toggles.map(([k,text])=>h('span',icon(k),text))));
  });
}
