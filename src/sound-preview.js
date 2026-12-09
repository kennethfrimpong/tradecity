import { h } from './business/kit.js';
import { playResultSound, resultSoundSets, saveResultSound, selectedResultSound } from './game-sound-cues.js';
import { matchReveal } from './match-presentation.js';
import './sound-preview.css';

const root=document.querySelector('#app');
let context, output, stop=()=>{};
const rows=[];
const status=h('p.sound-preview-status',{role:'status'},'Pick a sound to listen.');
const resultView=h('div.match-result.sound-preview-result',{hidden:true});
const updateChoice=()=>{
  const selected=selectedResultSound();
  for(const [id,button] of rows){
    button.setAttribute('aria-pressed',String(id===selected));
    button.textContent=id===selected?'Selected':'Use this set';
  }
};
const cards=Object.entries(resultSoundSets).map(([id,{label,description}])=>{
  const use=h('button.sound-preview-use',{type:'button',onclick:()=>{
    if(saveResultSound(id)){updateChoice();status.textContent=label+' will play for match results on this browser.';}
    else status.textContent='This browser could not save your choice.';
  }},'Use this set');
  rows.push([id,use]);
  return h('article.sound-preview-card',h('h2',label),h('p',description),
    h('div.sound-preview-samples',[['win','Win'],['draw','Draw'],['loss','Loss']].map(([result,title])=>
      h('button',{type:'button','aria-label':label+' · '+title,onclick:async()=>{
        try{
          if(!context){
            const AudioEngine=window.AudioContext??window.webkitAudioContext;
            context=new AudioEngine();output=context.createGain();output.gain.value=.9;output.connect(context.destination);
          }
          await context.resume();
          stop();stop=playResultSound(context,output,id,result);
          status.textContent=label+' · '+title;
          resultView.hidden=false;
          resultView.dataset.tone=result;
          resultView.replaceChildren(matchReveal(result,{win:'Victory',draw:'Draw',loss:'Defeat'}[result]));
        }catch{status.textContent='Audio is unavailable in this browser.';}
      }},title))),use);
});
document.title='Match sounds · TradeCity';
root.replaceChildren(h('main.sound-preview',h('a.sound-preview-back',{href:'/'},'‹ TradeCity'),h('h1','Match sounds'),
  h('div.sound-preview-grid',cards),status,resultView,
  h('button.sound-preview-reset',{type:'button',onclick:()=>{
    stop();
    if(saveResultSound(null)){updateChoice();status.textContent='Restored the Arcade match sounds.';}
    else status.textContent='This browser could not save your choice.';
  }},'Restore Arcade')));
updateChoice();
