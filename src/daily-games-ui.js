import {dailyGames,finishGame} from './daily-games.js';
import {h} from './business/kit.js';
import './daily-games.css';

const marks=count=>h('span.daily-marks',{'aria-hidden':'true'},[0,1,2].map(i=>
  h('i',{className:i<count?'earned':''},i<count?'✓':String(i+1))));
const score=card=>h('strong',card.today.length>=3?'Daily challenge complete':'Daily challenge',
  h('b',Math.min(card.today.length,3)+' / 3'));

export function addDailyCard(root,rows){
  const card=dailyGames();
  for(const {id,li} of rows){
    if(card.today.includes(id)){
      const done=h('span.daily-checked',{title:'Finished today','aria-label':'Finished today'},'✓');
      li.querySelector('a small')?.append(done);
    }
  }
  const details=h('details.daily-card',
    h('summary',marks(card.today.length),h('span',score(card),h('small',card.today.length>=3?
      'Come back tomorrow to keep your streak.':'Finish three different games today.'))),
    h('div.daily-record',
      h('span','Day streak',h('b',String(card.streak))),
      h('span','Games explored',h('b',card.seen.length+' / '+rows.length)),
      h('small','Saved on this device. Resets at local midnight.')));
  root.prepend(details);
  return details;
}

export function resultStamp(game){
  const card=finishGame(game);
  if(!card)return null;
  return h('div.daily-award',{role:'status'},marks(card.today.length),
    h('span',score(card),card.milestone?h('small','Games explored',' · '+card.seen.length):null));
}
