import { Ray, Vector3 } from 'three';
import { measuredBoards } from './ad-board-layout.js';
import { businessAt, currentShop } from './district.js';
import { floorNumber, insideMall, mallStoreAt } from './mall-layout.js';

const key = 'tradecity.engagement.session';
const endpoint = '/api/engagement';

export function createEngagement() {
  let session = globalThis.crypto?.randomUUID?.();
  try {
    session = sessionStorage.getItem(key) || session;
    if (session) sessionStorage.setItem(key, session);
  } catch {}
  const seen = new Set(), queue = [];
  const dwell = new Map();
  let sampleAt = 0, nextSend = 0, sending = false;
  const point = new Vector3(), projected = new Vector3(), ray = new Ray();

  function record(kind, entity) {
    const id = kind + ':' + entity;
    if (!session || seen.has(id)) return;
    seen.add(id);
    queue.push({ kind, entity });
  }

  function send(now) {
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

  function tick(now, player, camera, walls, active) {
    if (!session || now - sampleAt < 260) return;
    if (!active || document.hidden || now - sampleAt > 2500) dwell.clear();
    sampleAt = now;
    if (active && !document.hidden) {
      const { x, y, z } = player;
      const shop = insideMall(x,z) ? mallStoreAt(x,z,floorNumber(y)) : businessAt(x,z) ?? currentShop(x,z,y);
      const observed = shop ? [['store_visit', shop.id]] : [];
      camera.updateMatrixWorld();
      for (const board of measuredBoards) {
        if (!seen.has('ad_impression:' + board.id) && visible(board, camera, walls)) observed.push(['ad_impression', board.id]);
      }
      const present = new Set();
      for (const [kind, entity] of observed) {
        const id = kind + ':' + entity;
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
  addEventListener('pagehide', () => {
    if (!session || !queue.length) return;
    navigator.sendBeacon?.(endpoint, new Blob([JSON.stringify({ session, events: queue.slice(0, 16) })], { type: 'application/json' }));
  });
  return { tick, openCounter: id => record('counter_open', id) };
}
