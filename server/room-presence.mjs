export const AWAY_AFTER = 3 * 60_000;
export const RELEASE_AFTER = 15 * 60_000;
export const IDLE_WARNING = 60_000;
export const RECONNECT_WINDOW = 90_000;

export function activity(player, now) {
  const changed = player.away || Boolean(player.idleDeadline);
  player.lastActivity = now;
  player.away = false;
  player.idleDeadline = 0;
  return changed;
}

export function movementCounts(previous, next) {
  if (!previous) return true;
  const turn = next[3] - previous[3];
  return Math.hypot(next[0] - previous[0], next[1] - previous[1], next[2] - previous[2]) >= .20 ||
    Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) >= .34 ||
    previous[5] !== next[5];
}

export function presence(player, now, needsSeat) {
  const idle = now - player.lastActivity;
  if (needsSeat && idle >= RELEASE_AFTER - IDLE_WARNING) {
    if (!player.idleDeadline) {
      player.away = true;
      player.idleDeadline = Math.max(now + IDLE_WARNING, player.lastActivity + RELEASE_AFTER);
      return 'warning';
    }
    if (now >= player.idleDeadline) return 'release';
  } else if (player.idleDeadline) {
    player.idleDeadline = 0;
    return 'away';
  }
  if (idle >= AWAY_AFTER && !player.away) {
    player.away = true;
    return 'away';
  }
  return 'unchanged';
}
