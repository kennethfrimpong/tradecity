import catalog from './music-catalog.json';

const urls = import.meta.glob('./assets/music/*.m4a', { query: '?url', import: 'default', eager: true });
const loaded = catalog.flatMap(track => (track.files ?? []).flatMap((file, index) => {
  const url = urls[`./assets/music/${file}`];
  return url ? [{ ...track, id: index ? `${track.id}-${index + 1}` : track.id, url }] : [];
}));
export const recordings = Object.fromEntries(loaded.map(track => [track.id, track]));
const groups = {};
for (const track of loaded) (groups[track.group] ??= []).push(track);

const gentleShops = groups.shops?.filter(track => /lounge|jazz|bossa|samba/i.test(track.style)) ?? [];
const brighterShops = groups.shops?.filter(track => !gentleShops.includes(track)) ?? [];
export const radioPlaylists = {
  highlife: groups.street ?? [],
  lounge: gentleShops,
  afrobeats: brighterShops,
  quiet: groups.quiet ?? [],
  events: groups.events ?? [],
};

export function fieldPlaylist(zone, night) {
  return (groups.beds ?? []).filter(track => {
    if (zone === 'market') return track.id.startsWith('market-') || track.id.startsWith('african-village-market');
    if (zone === 'arcade' || zone === 'kitchen') return track.id.startsWith('the-shop');
    if (zone === 'garden') return track.id.startsWith('park-ambiences') || (!night && track.id.startsWith('amb-morning'));
    return zone === 'street' && !night && track.id.startsWith('amb-morning');
  });
}

export function createMusicRotation({ random = Math.random, history = [], remember = () => {} } = {}) {
  const recent = history.filter(id => typeof id === 'string').slice(-24);
  return (playlist, active = new Set()) => {
    if (!playlist.length) return null;
    const free = playlist.filter(track => !active.has(track.id));
    if (!free.length) return null;
    const fresh = free.filter(track => !recent.includes(track.id));
    // Small playlists still get a complete rotation before the oldest eligible track returns.
    const leastRecent = Math.min(...free.map(track => recent.lastIndexOf(track.id)));
    const available = fresh.length ? fresh : free.filter(track => recent.lastIndexOf(track.id) === leastRecent);
    const chosen = available[Math.floor(random() * available.length)];
    recent.push(chosen.id);
    if (recent.length > 24) recent.shift();
    remember(recent);
    return chosen;
  };
}
