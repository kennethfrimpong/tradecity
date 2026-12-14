import { playerLooks } from './player-look-catalog.js';

const profileKey = 'tradecity.profile';
const guestName = () => 'Guest '+(1000+Math.floor(Math.random()*9000));

export function savedPlayerProfile() {
  try {
    const profile = JSON.parse(localStorage.getItem(profileKey));
    if (Number.isInteger(profile?.look) && playerLooks[profile.look]) {
      return { name: /^Guest \d{4}$/.test(profile.name??'')?profile.name:guestName(), look:profile.look, extras:profile.extras, plate:'guest' };
    }
  } catch {}
  return null;
}

export function savePlayerProfile(profile) {
  const name=profile.plate==='guest'?profile.name:savedPlayerProfile()?.name??guestName();
  try { localStorage.setItem(profileKey, JSON.stringify({name,look:profile.look,extras:profile.extras})); } catch {}
}

export function clearPlayerProfile() {
  localStorage.removeItem(profileKey);
  localStorage.removeItem('tradecity.name');
  localStorage.removeItem('tradecity.look');
}

export function playerOutfit(profile) {
  return playerLooks[profile?.look]?.[1] ?? '';
}

export function guestPlayerProfile() {
  // Guests start in a random human look, so a room of newcomers isn't a row of identical twins.
  const humans = playerLooks.flatMap(([model], id) => model.startsWith('pet:') ? [] : [id]);
  return { name:guestName(),look:humans[Math.floor(Math.random() * humans.length)]??0,plate:'guest' };
}
