export const npcLevels = ['easy', 'medium', 'advanced'];
export const defaultNpcLevel = 'medium';

export function npcLevel(value) {
  return npcLevels.includes(value) ? value : defaultNpcLevel;
}

export const npcLevelLabel = level => level[0].toUpperCase() + level.slice(1);

export function npcRankingMode(mode, level) {
  return mode === 'npc' && npcLevel(level) !== defaultNpcLevel ? 'npc-' + level : mode;
}

export function rankBotMoves(moves, score, random) {
  return moves.map(move => ({move, merit: score(move) + random() * .22}))
    .sort((a,b) => b.merit - a.merit).map(({move}) => move);
}

// One calibration per game. A narrow result keeps the middle setting.
export function recommendNpcLevel(round) {
  if (!Number.isInteger(round?.winner)) return null;
  if (round.winner === -1) return defaultNpcLevel;
  const {score,game,winner} = round;
  const margin = game === 'oware' ? 4 : game === 'dame' ? 2 : game === 'dots' ? 1 : 0;
  if (margin && Math.abs(score[0] - score[1]) <= margin) return defaultNpcLevel;
  if (game === 'ludo' && round.tokens.filter(tokens => tokens.filter(token => token === 56).length >= 3).length > 1)
    return defaultNpcLevel;
  if (game === 'mini-golf' && Math.abs(score[0] - score[1]) <= 2) return defaultNpcLevel;
  if (game === 'pilolo' && Math.abs(round.ended - round.started - 86000) <= 6000) return defaultNpcLevel;
  return winner === 0 ? 'advanced' : 'easy';
}
