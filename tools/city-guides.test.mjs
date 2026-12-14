import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import library from '../commerce/src/homepage-library.json' with {type:'json'};

const file = path => new URL('../'+path, import.meta.url);
const read = path => readFileSync(file(path),'utf8');
const sitemap = read('public/sitemap.xml');
const nginx = read('commerce/preview.nginx.conf').split('map $request_uri $tradecity_page_robots {')[1].split('}')[0];
const build = read('vite.config.js');
const pages = {
  'virtual-shopping': library.cards.haven.arrival,
  'virtual-mall': library.cards.mall.arrival,
  restaurants: library.cards.wura.arrival,
  businesses: library.cards.haven.arrival,
  advertise: 'arcade',
};

test('public city guides have a single indexable canonical URL and a working entrance',()=>{
  assert.match(nginx,/default "noindex, nofollow";/);
  const titles=new Set();
  for (const [slug, arrival] of Object.entries(pages)) {
    const url='https://tradecity.app/'+slug+'/';
    const path=slug+'/index.html';
    const html=read(path);
    assert.ok(build.includes("'"+path+"'"),path);
    assert.equal(sitemap.split('<loc>'+url+'</loc>').length,2,url);
    assert.ok(nginx.includes('/'+slug+'/ "";'),url);
    assert.ok(html.includes('rel="canonical" href="'+url+'"'),url);
    const data=JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
    assert.equal(data.url,url);
    assert.equal(data.name,html.match(/<title>(.*?)<\/title>/)[1]);
    titles.add(data.name);
    assert.ok(html.includes('arrival='+arrival+'&amp;enter=1&amp;online=1'),slug);
    assert.equal((html.match(/<h1>/g)||[]).length,1);
    for(const [,link] of html.matchAll(/href="\/([a-z-]+)\/"/g)){
      assert.ok(existsSync(file(link+'/index.html')),link);
    }
  }
  assert.equal(titles.size,Object.keys(pages).length);
});
