import { h } from './business/kit.js';
import { defaultNpcLevel, npcLevelLabel, npcLevels, recommendNpcLevel } from './npc-difficulty.js';

const keyFor = game => 'tradecity.npc-difficulty.' + game;
const memory = new Map();

function preferences(game) {
  if (memory.has(game)) return memory.get(game);
  let stored;
  try { stored = JSON.parse(localStorage.getItem(keyFor(game))); } catch {}
  const entry = {
    completed:Math.min(4,Math.max(0,Number(stored?.completed)||0)),
    choice: npcLevels.includes(stored?.choice) ? stored.choice : 'adaptive',
    recommendation: npcLevels.includes(stored?.recommendation) ? stored.recommendation : null,
  };
  memory.set(game, entry);
  return entry;
}

function save(game, entry) {
  try { localStorage.setItem(keyFor(game), JSON.stringify(entry)); } catch {}
}

export function npcMatchSettings(game) {
  const {choice, recommendation} = preferences(game);
  return {level: choice === 'adaptive' ? recommendation ?? defaultNpcLevel : choice,
    calibrate: choice === 'adaptive'};
}

export function calibrateNpcMatch(game, round, settings) {
  if (!settings?.calibrate) return null;
  const entry = preferences(game);
  if ((entry.completed??0)>=4) return null;
  const level = recommendNpcLevel(round);
  if (!level) return null;
  entry.completed=(entry.completed??0)+1;
  const levels=['easy','medium','advanced'];
  const current=levels.indexOf(entry.recommendation??defaultNpcLevel);
  entry.recommendation=levels[Math.max(current-1,Math.min(current+1,levels.indexOf(level)))];
  save(game, entry);
  return entry.recommendation;
}

export function npcDifficultyPicker(game) {
  const entry = preferences(game);
  const options = ['adaptive', ...npcLevels].map(level => h('option', {value:level},
    level === 'adaptive' && entry.recommendation
      ? 'Adaptive · ' + npcLevelLabel(entry.recommendation) : npcLevelLabel(level)));
  const hint = h('span.rec-muted', {role:'status'});
  const select = h('select', {onchange: () => {
    entry.choice = select.value;
    save(game, entry);
    refresh();
  }}, options);
  const refresh = () => {
    hint.textContent = entry.choice === 'adaptive' && !entry.recommendation
      ? 'Adjusts over your first four matches.'
      : '';
    hint.hidden = !hint.textContent;
  };
  select.value = entry.choice;
  refresh();
  return h('label.npc-difficulty', h('span','NPC difficulty'), select, hint);
}

export function npcMatchNote(round, recommended) {
  if (!round.difficulty) return null;
  return recommended
    ? {title:'Recommended difficulty', detail:npcLevelLabel(recommended) + ' · Applied to your next Adaptive match'}
    : {title:'NPC difficulty', detail:npcLevelLabel(round.difficulty)};
}
