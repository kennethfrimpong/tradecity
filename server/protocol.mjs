// The binary messages between the game and the room server, shared by both (the game imports
// this file too). Positions are the only thing sent ten times a second, so they are packed;
// the rare messages (welcome, roster, hello) stay JSON text.
//
//   position, game → server   10 bytes   u8 2 · i16 x · i16 y · i16 z · i16 yaw · u8 speed
//   snapshot, server → game   1 + 14 per player
//                                         u8 1 · [u32 id · i16 x · i16 y · i16 z · i16 yaw · u8 speed · u8 flags]…
//
// x, y, z in centimetres, yaw in 1/10000 radian, speed in 1/50 m/s; little-endian throughout.
// flags bit 0: teleport without interpolation. Bits 1–3: standing, chair, floor seat, airborne or crouched.
export const SNAPSHOT = 1, POSITION = 2, ENTRY = 14;
// Generous bounds around the walkable district; also keeps every value inside an int16.
export const BOUNDS = { x: [-164, 138], y: [-2, 30], z: [-65, 415] };
const CM = 100, ANGLE = 10000, SPEED = 50;
export const MAX_GAIT_SPEED = 5.1;
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
// Preserve centimetre precision and every original wire value. Southern
// coordinates beyond 195m use the otherwise unused negative int16 range.
function packZ(z){
  const cm=Math.round(clamp(z,BOUNDS.z)*CM);
  return cm>19500?13000-cm:cm;
}
const unpackZ=n=>(n< -6500?13000-n:n)/CM;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

const view = bytes => bytes instanceof ArrayBuffer ? new DataView(bytes) : new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

export function encodePosition(x, y, z, yaw, speed, pose = 0) {
  const out = new DataView(new ArrayBuffer(pose ? 11 : 10));
  out.setUint8(0, POSITION);
  out.setInt16(1, Math.round(clamp(x, BOUNDS.x) * CM), true);
  out.setInt16(3, Math.round(clamp(y, BOUNDS.y) * CM), true);
  out.setInt16(5, packZ(z), true);
  out.setInt16(7, Math.round(wrap(yaw) * ANGLE), true);
  out.setUint8(9, Math.round(clamp(speed, [0, MAX_GAIT_SPEED]) * SPEED));
  if (pose) out.setUint8(10, pose & 15);
  return out.buffer;
}
// Returns [x, y, z, yaw, speed], already inside the bounds, or null if it isn't a position.
export function decodePosition(bytes) {
  const v = view(bytes);
  if ((v.byteLength !== 10 && v.byteLength !== 11) || v.getUint8(0) !== POSITION) return null;
  return [
    clamp(v.getInt16(1, true) / CM, BOUNDS.x), clamp(v.getInt16(3, true) / CM, BOUNDS.y), clamp(unpackZ(v.getInt16(5, true)), BOUNDS.z),
    wrap(v.getInt16(7, true) / ANGLE), clamp(v.getUint8(9) / SPEED, [0, MAX_GAIT_SPEED]),
    ...(v.byteLength === 11 ? [v.getUint8(10) & 15] : []),
  ];
}

// players: [[id, x, y, z, yaw, speed, flags], …] → bytes
export function encodeSnapshot(players) {
  const out = new DataView(new ArrayBuffer(1 + ENTRY * players.length));
  out.setUint8(0, SNAPSHOT);
  let o = 1;
  for (const [id, x, y, z, yaw, speed, flags] of players) {
    out.setUint32(o, id, true);
    out.setInt16(o + 4, Math.round(x * CM), true);
    out.setInt16(o + 6, Math.round(y * CM), true);
    out.setInt16(o + 8, packZ(z), true);
    out.setInt16(o + 10, Math.round(yaw * ANGLE), true);
    out.setUint8(o + 12, Math.round(speed * SPEED));
    out.setUint8(o + 13, flags & 15);
    o += ENTRY;
  }
  return out.buffer;
}
export function decodeSnapshot(bytes) {
  const v = view(bytes);
  if (v.byteLength < 1 || v.getUint8(0) !== SNAPSHOT || (v.byteLength - 1) % ENTRY) return null;
  const players = [];
  for (let o = 1; o < v.byteLength; o += ENTRY) players.push([
    v.getUint32(o, true), v.getInt16(o + 4, true) / CM, v.getInt16(o + 6, true) / CM, unpackZ(v.getInt16(o + 8, true)),
    v.getInt16(o + 10, true) / ANGLE, v.getUint8(o + 12) / SPEED, v.getUint8(o + 13) & 15,
  ]);
  return players;
}

// Emotes a player can send; the room server passes them on to players nearby. 'call' is a pet's own
// sound (bark, meow…), worked out by each game from the sender's look.
export const EMOTES = ['wave', 'laugh', 'clap', 'heart', 'dance', 'thumbs', 'call'];
export const EMOTE_REACH = 32, EMOTE_GAP_MS = 900;
