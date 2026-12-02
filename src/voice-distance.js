export function nearbyVoiceGain(distance) {
  const excess = Math.max(0, distance - 1.8);
  const tail = Math.min(1, Math.max(0, (distance - 5) / 11));
  return (1 - tail * tail * (3 - 2 * tail)) / (1 + (excess / 3.4) ** 1.8);
}
