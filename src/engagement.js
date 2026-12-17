import {optionalMetrics} from './privacy-choice.js';
import {onMerchantActivity} from './merchant-activity.js';
import { Ray, Vector3 } from 'three';
import { hasCreative } from './ad-artwork.js';
import { creativeFor } from './game-advertising.js';
import { measuredBoards, terraceAdBoard, terraceBoard } from './ad-board-layout.js';
import { businessAt, currentShop } from './district.js';
import { floorNumber, insideMall, mallStoreAt } from './mall-layout.js';

const key = 'tradecity.engagement.session';
const endpoint = '/api/engagement';

export function createEngagement() {
  let session = optionalMetrics()&&globalThis.crypto?.randomUUID?.();
  try {
    if(session)session = sessionStorage.getItem(key) || session;
    if (session&&optionalMetrics()) sessionStorage.setItem(key, session);
  } catch {}
  const seen = new Set(), queue = [];
  const activities=new Set();
  const dwell = new Map();
  let sampleAt = 0, nextSend = 0, sending = false;
  const point = new Vector3(), projected = new Vector3(), ray = new Ray();

  const revisionFor=id=>creativeFor(id)?.revision??0;
  const eventId=(kind,entity)=>kind+':'+entity+(kind==='ad_impression'?':'+revisionFor(entity):'');
  function record(kind, entity, vendorId, productId) {
    if(!optionalMetrics()||navigator.webdriver)return;
    const id=eventId(kind,entity)+(productId?':'+productId:'');
    if (!session || seen.has(id)) return;
    if(kind==='store_visit')activities.add('shopping');
    if(kind==='counter_open')activities.add('counter');
    seen.add(id);
    queue.push({kind,entity,vendorId,productId,revision:kind==='ad_impression'?revisionFor(entity):undefined});
  }

  onMerchantActivity(record);
  function send(now) {
    if(!optionalMetrics()){queue.length=0;return;}
    if (!queue.length || sending || now < nextSend) return;
    const batch = queue.slice(0, 16);
    sending = true;
    fetch(endpoint, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ session, events: batch }), keepalive: true,
    }).then(response => {
      if (response.ok || [400, 403, 413].includes(response.status)) queue.splice(0, batch.length);
      nextSend = performance.now() + (response.ok ? 1500 : 30_000);
    }).catch(() => { nextSend = performance.now() + 30_000; }).finally(() => { sending = false; });
  }

  function visible(board, camera, walls) {
    const { x, y, z, face, width, height = width / 2, angle } = board;
    const nx = angle === undefined ? 0 : Math.sin(angle);
    const nz = angle === undefined ? face : Math.cos(angle);
    if ((camera.position.x - x) * nx + (camera.position.z - z) * nz < .7 ||
        camera.position.distanceToSquared(point.set(x, y, z)) > 65 ** 2) return false;
    const samples = [[0, 0], [-.43, -.40], [-.43, .40], [.43, -.40], [.43, .40]];
    let count = 0, minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [u, v] of samples) {
      point.set(x + nz * width * u + nx * .018, y + height * v, z - nx * width * u + nz * .018);
      projected.copy(point).project(camera);
      if (projected.z < -1 || projected.z > 1 || Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1) continue;
      ray.origin.copy(camera.position);
      ray.direction.copy(point).sub(ray.origin).normalize();
      const distance = ray.origin.distanceTo(point);
      if (walls.some(wall => {
        const hit = ray.intersectBox(wall, point);
        return hit && ray.origin.distanceTo(hit) < distance - .19;
      })) continue;
      count++;
      minX = Math.min(minX, projected.x);
      minY = Math.min(minY, projected.y);
      maxX = Math.max(maxX, projected.x);
      maxY = Math.max(maxY, projected.y);
    }
    return count >= 3 && maxX - minX > .055 && maxY - minY > .045;
  }

  function onScreen(entity){
    const node=[...document.querySelectorAll('[data-placement]')].find(item=>item.dataset.placement===entity);
    if(!node)return false;
    const shell=node.closest('dialog');
    if(shell&&!shell.open)return false;
    if(node.checkVisibility&&!node.checkVisibility({opacityProperty:true,visibilityProperty:true}))return false;
    const bounds=node.getBoundingClientRect(), panel=shell?.getBoundingClientRect();
    const clipped=Math.min(bounds.bottom,innerHeight,panel?.bottom??innerHeight)-Math.max(bounds.top,0,panel?.top??0);
    const top=document.elementFromPoint(bounds.left+bounds.width/2,bounds.top+bounds.height/2);
    if(!top||shell&&!shell.contains(top))return false;
    return bounds.width>12&&bounds.height>0&&clipped>=bounds.height*.75&&bounds.left>=0&&bounds.right<=innerWidth;
  }

  function tick(now, player, camera, walls, active) {
    if (!session || !optionalMetrics() || now - sampleAt < 260) return;
    if (document.hidden || now - sampleAt > 800) dwell.clear();
    sampleAt = now;
    if (!document.hidden) {
      const { x, y, z } = player;
      const shop = active?(insideMall(x,z)?mallStoreAt(x,z,floorNumber(y)):businessAt(x,z)??currentShop(x,z,y)):null;
      const observed = shop ? [['store_visit', shop.id]] : [];
      camera.updateMatrixWorld();
      const worldBoards=[...measuredBoards,...[terraceAdBoard,terraceBoard].filter(board=>hasCreative(creativeFor(board.id)))];
      if(active)for (const board of worldBoards) {
        const creative=creativeFor(board.id);
        if(!creative?.enabled||(creative.hasImage&&!creative.imageShown))continue;
        if (!seen.has(eventId('ad_impression',board.id)) && visible(board, camera, walls)) observed.push(['ad_impression', board.id]);
      }
      if(!active)for(const item of document.querySelectorAll('[data-placement]')){
        const id=item.dataset.placement;
        if(Number(item.dataset.revision)===revisionFor(id)&&!seen.has(eventId('ad_impression',id))&&onScreen(id))observed.push(['ad_impression',id]);
      }
      const present = new Set();
      for (const [kind, entity] of observed) {
        const id=eventId(kind,entity);
        if (seen.has(id)) continue;
        present.add(id);
        if (!dwell.has(id)) dwell.set(id, now);
        if (now - dwell.get(id) >= 1000) record(kind, entity);
      }
      for (const id of dwell.keys()) if (!present.has(id)) dwell.delete(id);
    }
    send(now);
  }

  document.addEventListener('visibilitychange', () => { dwell.clear(); });
  addEventListener('tradecity-metrics-off',()=>{
    session=null;queue.length=0;seen.clear();activities.clear();dwell.clear();
  });
  addEventListener('pagehide', () => {
    if (!optionalMetrics() || !session || !queue.length) return;
    navigator.sendBeacon?.(endpoint, new Blob([JSON.stringify({ session, events: queue.slice(0, 16) })], { type: 'application/json' }));
  });
  return { tick, activities:()=>activities, openCounter: id => record('counter_open', id) };
}
