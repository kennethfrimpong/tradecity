import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const root = new URL('../', import.meta.url);
const manifest = new URL('src/music-catalog.json', root);
const destination = fileURLToPath(new URL('src/assets/music/', root));
const tracks = JSON.parse(await readFile(manifest, 'utf8'));
const temporary = await mkdtemp(join(tmpdir(), 'tradecity-music-'));
const mac = 'https://incompetech.com/music/royalty-free/';
const oga = 'https://opengameart.org/sites/default/files/';

async function fetchSource(url) {
  const response = await fetch(url, {
    headers: { 'User-Agent': 'TradeCity/1.0 (approved Creative Commons audio import)' }, signal: AbortSignal.timeout(90000),
  });
  if (!response.ok) throw new Error(`Publisher returned ${response.status} for ${url}`);
  return response;
}

const catalogue = new Map((await (await fetchSource(mac + 'pieces.json')).json()).map(track => [track.isrc, track]));
const direct = {
  'urban-theme': [oga + 'urban_theme_bpm115.mp3'],
  'african-village-market-busy-many-people': ['https://cdn.freesound.org/previews/173/173153_1661766-hq.mp3'],
  'market-recorded-audio': ['https://upload.wikimedia.org/wikipedia/commons/a/ae/Market_recorded_audio.ogg'],
  'park-ambiences': ['birds', 'river', 'wind'].map(kind => `${oga}park_ambience_${kind}.wav`),
  'amb-morning-sounds-perfect-loop': [oga + 'amb_morning.ogg'],
};

async function sources(track) {
  if (track.isrc) {
    const { filename, bpm } = catalogue.get(track.isrc);
    track.bpm = Number(bpm) || undefined;
    return [mac + 'mp3-royaltyfree/' + encodeURIComponent(filename)];
  }
  if (track.albumTrack) return [`https://audio.chriszabriskie.com/cylinders/cylinders-${String(track.albumTrack).padStart(2, '0')}.m4a`];
  if (track.artist === 'Scott Buckley') {
    const html = await (await fetchSource(track.source)).text();
    const url = html.match(/https:\/\/www\.scottbuckley\.com\.au\/library\/wp-content\/uploads\/[^"'<>\s]+\.mp3/i)?.[0];
    if (!url) throw new Error(`Could not find the MP3 for ${track.title}`);
    return [url];
  }
  return direct[track.id];
}

async function download(url, file) {
  await writeFile(file, Buffer.from(await (await fetchSource(url)).arrayBuffer()));
}

async function encode(input, file, bed) {
  const output = join(destination, file);
  const staged = join(temporary, file);
  await exec('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'error', '-y', '-i', input, '-map', '0:a:0', '-map_metadata', '-1',
    ...(bed ? ['-t', '65', '-ac', '1'] : ['-ac', '2']), '-af', bed ? 'loudnorm=I=-28:TP=-3:LRA=11' : 'loudnorm=I=-21:TP=-2:LRA=11',
    '-ar', '44100', '-c:a', 'aac', '-b:a', bed ? '48k' : '80k', '-movflags', '+faststart', staged]);
  await rename(staged, output);
  return output;
}

async function importTrack(track) {
  if (track.files?.length && (await Promise.all(track.files.map(file => stat(join(destination, file)).catch(() => null)))).every(Boolean)) return;
  const names = [];
  if (track.id === 'the-shop') {
    const archive = join(temporary, 'the-shop.zip');
    await download(oga + 'legit_audio_-_the_shop_free_sfx_mp3.zip', archive);
    const entries = (await exec('unzip', ['-Z1', archive])).stdout.trim().split('\n').filter(entry => /\.mp3$/i.test(entry) && !entry.startsWith('__MACOSX/'));
    for (const [index, entry] of entries.entries()) {
      const input = join(temporary, `${track.id}-${index}.mp3`);
      const { stdout } = await exec('unzip', ['-p', archive, entry], { encoding: 'buffer', maxBuffer: 16 * 1024 * 1024 });
      await writeFile(input, stdout);
      const file = `${track.id}-${index + 1}.m4a`;
      await encode(input, file, true);
      names.push(file);
    }
  } else {
    const urls = await sources(track);
    if (!urls?.length) throw new Error('No source for ' + track.title);
    for (const [index, url] of urls.entries()) {
      const file = `${track.id}${urls.length > 1 ? '-' + (index + 1) : ''}.m4a`;
      const original = join(temporary, track.id + '-' + index);
      await download(url, original);
      await encode(original, file, track.group === 'beds');
      names.push(file);
    }
  }
  if (!names.length) throw new Error('No audio found for ' + track.title);
  track.files = names;
  console.log(`${track.title} · ${names.length} recording${names.length === 1 ? '' : 's'}`);
}

try {
  await mkdir(destination, { recursive: true });
  const queue = [...tracks];
  const failed = [];
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let track = queue.shift(); track; track = queue.shift()) {
      try { await importTrack(track); }
      catch (error) { failed.push(track.title); console.error(`${track.title}: ${error.message}`); }
    }
  }));
  await writeFile(manifest, JSON.stringify(tracks, null, 2) + '\n');
  if (failed.length) process.exitCode = 1;
} finally { await rm(temporary, { recursive: true, force: true }); }
