import { petInfo, petOutfits, playablePets } from './pet-avatar-catalog.js';

import {locals as originalLocals} from './city-locals.js';
import {citizens} from './resident-styles.js';
const locals=[...originalLocals,...citizens];
const localId=look=>'local:'+look.name.toLowerCase();

// The array index is the outfit number sent to the room server.
export const playerLooks = [
  ['visitor', 'Green tee', null],
  ['customer', 'Plum print', { top: '#705066', bottom: '#584b4d', print: 1, hair: 'braids' }],
  ['neighbor', 'Olive jacket', { top: '#897b57', bottom: '#565344', hair: 'crop', accessories: ['glasses', 'backpack'] }],
  ['browser', 'Rust jacket', { top: '#9b4a3c', bottom: '#47483f', hair: 'crop', accessories: ['satchel'] }],
  ['reader', 'Indigo top', { top: '#3c7d8c', bottom: '#3b3338', hair: 'puff', accessories: ['earrings'] }],
  ['customer', 'Blue cap', { top: '#2f6b8a', bottom: '#2d3436', hair: 'cap', hairColor: 0x2b2b2b }],
  ['neighbor', 'Gold print', { top: '#d9a52e', bottom: '#3d3a33', print: 1, hair: 'cap', hairColor: 0x1f5d4a }],
  ['browser', 'Forest jacket', { top: '#3f7d4e', bottom: '#2f3640', hair: 'braids', accessories: ['backpack'] }],
  ['reader', 'Rust print', { top: '#b84a3a', bottom: '#4a4560', print: 1, hair: 'wrap', hairColor: 0xe0b13a }],
  ['customer', 'Cream jacket', { top: '#e7e1d3', bottom: '#5a4a3a', hair: 'crop', accessories: ['glasses'] }],
  ['neighbor', 'Violet wrap', { top: '#7b3fa0', bottom: '#2a2b2e', hair: 'puff' }],
  ['browser', 'Orange print', { top: '#ff7a1a', bottom: '#3b3338', print: 1, hair: 'wrap', hairColor: 0x14112b }],
  // Animals, played at a grown-up's height, fully dressed (see petOutfits).
  ...playablePets.map(name => ['pet:' + name, petOutfits[name].label, { pet: name, top: petInfo(name).color }]),
  // Append only. A saved look ID also travels over room snapshots.
  ...locals.map(person=>[localId(person),person.title,person]),
];

export const playerCharacters = [
  // Kojo and Abena are also NPCs at the game tables (with other faces), so the wardrobe uses names
  // no one else in the city has.
  ['visitor', 'Yaw'], ['customer', 'Esi'], ['neighbor', 'Kwame'], ['browser', 'Ekow'], ['reader', 'Serwaa'],
  ...locals.map(person=>[localId(person),person.name]),
  ...playablePets.map(name => ['pet:' + name, name, petInfo(name).breed]),
];
