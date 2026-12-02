const names = [
  'Mango Terrace', 'Palm Walk', 'Lantern Court', 'Indigo Lane',
  'Coastal Steps', 'Cocoa Court', 'Garden Gate', 'Market Row',
  'Hibiscus Walk', 'Copper Square', 'Baobab Court', 'Junction Terrace',
];

export function roomName(id) {
  const match = /^w([1-9]\d*)r([1-9]\d*)$/.exec(String(id ?? ''));
  if (!match) return 'Accra Street';
  const worker = Number(match[1]) - 1, room = Math.max(0, Number(match[2]) - 1);
  const diagonal = worker + room;
  const index = diagonal * (diagonal + 1) / 2 + worker;
  const round = Math.floor(index / names.length);
  return names[index % names.length] + (round ? ' ' + (round + 1) : '');
}

export const roomCodeAlphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function normalizeRoomCode(value) {
  const code = typeof value === 'string' ? value.toUpperCase().replace(/[\s-]/g, '') : '';
  return code.length === 8 && [...code].every(letter => roomCodeAlphabet.includes(letter)) ? code : '';
}

export function formatRoomCode(code) {
  const normalized = normalizeRoomCode(code);
  return normalized ? normalized.slice(0, 4) + '-' + normalized.slice(4) : '';
}
