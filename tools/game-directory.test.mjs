import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gameGroups,arcadeGames} from '../src/game-directory.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const games=gameGroups.flatMap(({games})=>games);
const directory=read('games/index.html');
const sitemap=read('public/sitemap.xml');
const nginx=read('commerce/preview.nginx.conf');
const build=read('vite.config.js');

test('board games lead both pickers and each label stays paired with its actual destination',()=>{
  assert.equal(gameGroups[0].title,'Board games');
  assert.deepEqual(Array.from(directory.matchAll(/&amp;arrival=([^&]+)&amp;enter=1&amp;online=1&amp;play=1/g),m=>m[1]),games.map(g=>g.arrival));
});

test('every home game has exactly one direct launch and a matching public rules link',()=>{
  assert.equal(new Set(games.map(g=>g.arrival)).size,games.length);
  assert.equal((directory.match(/class="game-rules-link"/g)??[]).length,games.length);
  for(const {arrival,guide} of games){
    const link='/?city=tradecity&amp;arrival='+arrival+'&amp;enter=1&amp;online=1&amp;play=1';
    const row=directory.split('\n').filter(line=>line.includes('href="'+link+'"'));
    assert.equal(row.length,1,arrival);
    assert.ok(row[0].includes('href="'+guide+'"'),guide);
    const [route,anchor]=guide.split('#');
    const file=route.slice(1)+'index.html';
    const html=read(file);
    assert.ok(html.includes('href="'+link+'"'),file);
    if(anchor)assert.ok(html.includes('id="'+anchor+'"'),anchor);
    assert.ok(build.includes("'"+file+"'"),file);
    assert.ok(sitemap.includes('<loc>https://tradecity.app'+route+'</loc>'),route);
    assert.ok(nginx.includes(route.split('/')[2]),route);
  }
});

test('arcade challenges have a single entrance per machine and distinct controls',()=>{
  assert.equal(new Set(arcadeGames.map(({x,z})=>x+','+z)).size,arcadeGames.length);
  for(const {name,rules,arrival} of arcadeGames){
    assert.ok(games.some(game=>game.arrival===arrival&&game.name===name));
    assert.ok(read('games/sunset-arcade/index.html').includes(rules),name);
  }
});
