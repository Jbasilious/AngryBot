// The shapes a movement takes over time: each turns how far through a gesture it is, `k` from 0 to 1, into how
// far a part of it has gone.

// A value moving smoothly through `points`, each [moment, value], holding still before the first and after the last.
export function keys(k, ...points) {
  const next = points.findIndex(([at]) => at > k);
  if (next === -1) return points.at(-1)[1];
  if (next === 0) return points[0][1];
  const [from, a] = points[next - 1];
  const [to, b] = points[next];
  return a + (b - a) * smooth((k - from) / (to - from));
}

// How high a hoof is that leaves something at the first of `moments` and comes back down on it at each of the
// others, rising in between like a thrown thing: 0 at each moment, 1 midway.
export function taps(k, ...moments) {
  for (let n = 1; n < moments.length; n++) {
    const from = moments[n - 1];
    const hit = moments[n];
    if (k >= from && k < hit) return (4 * (k - from) * (hit - k)) / (hit - from) ** 2;
  }
  return 0;
}

// A start, as at a sudden noise: nothing until `x` reaches 0, all of it a moment later, then dying away.
export function startle(x) {
  if (x < 0) return 0;
  const t = x / 0.025;
  return t * Math.exp(1 - t);
}

// Up and back down once.
export function swell(k) {
  return Math.sin(Math.min(1, Math.max(0, k)) * Math.PI);
}

// Up, held, and back down.
export function plateau(k) {
  return smooth(Math.min(k / 0.2, (1 - k) / 0.25));
}

export function smooth(x) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}
