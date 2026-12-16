import { ludoCell } from './terrace-rules.js';

// Preserve the exact move for each counter. When one piece has two paths
// to the same square, use the first legal path (forward before shortcuts).
export function ludoDestinations(seat,choices){
  const ends=new Map();
  for(const move of choices){
    const key=ludoCell(seat,move.destination,move.index).join('-');
    if(!ends.has(key))ends.set(key,new Map());
    const byPiece=ends.get(key);
    if(!byPiece.has(move.index))byPiece.set(move.index,move);
  }
  return ends;
}
