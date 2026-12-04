// The hill, as numbers: a start deck, a steep run-in, a kicker far too big, a gap, a steep landing and a stadium to
// stop in. The course runs toward +Z from the start gate at z = 0, centred on x = 0, so a rider's right is -X.
// `ground` is the mountain as it lies; `surface` is what a board touches, which is the kicker where there is one.

import { hash } from '../scene/sculpt.js';

const DEG = Math.PI / 180;
const CELL = 0.5;

// How steeply the mountain falls from each z on, in degrees, eased between one entry and the next.
const FALL = [
  [-80, 0], [-2, 0], [20, 37], [214, 37], [258, 8], [402, 8], [440, 42], [690, 42], [812, 0], [915, 0], [960, -9], [1040, -14],
];
const FIRST = FALL[0][0];
const LAST = FALL[FALL.length - 1][0];

const RUN_IN = 37 * DEG;
const TAKEOFF = 28 * DEG;
const RADIUS = 98;
const TRANSITION = 208;                                                          // the kicker starts to curve up here
const STRAIGHT = TRANSITION + RADIUS * (Math.sin(RUN_IN) + Math.sin(TAKEOFF));   // the curve ends here
const LIP = STRAIGHT + 14;

export const COURSE = {
  deck: -26,              // the back of the start deck
  transition: TRANSITION,
  lip: LIP,
  takeoff: TAKEOFF,
  kickerHalfWidth: 13,
  knuckle: 418,           // where the landing starts
  landingEnds: 730, 
  finish: 835,            // the stadium floor, where everyone brakes
  fence: 945,             // the end of it
};

// Speed gates on the run-in. Riding between the posts shoves a horse downhill.
export const GATES = [
  { x: 5, z: 62 }, { x: -6, z: 108 }, { x: 5, z: 154 }, { x: 0, z: 198 },
];
export const GATE_HALF_WIDTH = 3.4;

const heights = integrate();

// The middle of the mountain at `z`, without the kicker.
export function centreHeight(z) {
  if (z <= FIRST) return heights[0];
  const along = (z - FIRST) / CELL;
  const i = Math.floor(along);
  if (i >= heights.length - 1) return heights[heights.length - 1] + (z - LAST) * Math.tan(14 * DEG);
  return heights[i] + (heights[i + 1] - heights[i]) * (along - i);
}

// The middle of the kicker at `z`, from the start of its transition to the lip.
export function kickerHeight(z) {
  const from = centreHeight(TRANSITION);
  const bend = Math.min(z, STRAIGHT);
  const angle = Math.asin(Math.sin(RUN_IN) - (bend - TRANSITION) / RADIUS);
  return from + RADIUS * (Math.cos(RUN_IN) - Math.cos(angle)) + Math.max(0, z - STRAIGHT) * Math.tan(TAKEOFF);
}

// Half the width of the groomed snow at `z`.
export function halfWidth(z) {
  const runIn = 17;
  const landing = 46;
  return runIn + (landing - runIn) * ease((z - COURSE.lip) / 70);
}

export function onKicker(x, z) {
  return z >= COURSE.transition && z <= COURSE.lip && Math.abs(x) <= COURSE.kickerHalfWidth;
}

// The mountain at (x, z): groomed flat across the course, banked up at its edges, rising in terraces for the crowd
// beside the landing, and wild beyond.
export function ground(x, z) {
  const out = Math.abs(x) - halfWidth(z);
  let y = centreHeight(z);
  if (out <= 0) return y;
  const stadium = ease((z - COURSE.lip) / 60);
  y += 2.2 * ease(out / 9);
  y += stadium * 0.3 * Math.min(Math.max(out - 5, 0), 46);
  const wild = ease((out - (16 + 40 * stadium)) / 60);
  if (wild > 0) y += wild * (0.22 * Math.min(out, 400) + 26 * (hills(x / 90, z / 90) - 0.35) + 5 * hills(x / 22, z / 22));
  return y;
}

export function surface(x, z) {
  return onKicker(x, z) ? kickerHeight(z) : ground(x, z);
}

// The way the snow faces at (x, z), written into `out`.
export function surfaceNormal(x, z, out) {
  const reach = 0.4;
  const kicker = onKicker(x, z);
  const ahead = kicker && z + reach > COURSE.lip ? 0 : reach;
  const behind = !kicker && onKicker(x, z - reach) ? 0 : reach;
  const dz = (surface(x, z + ahead) - surface(x, z - behind)) / (ahead + behind);
  const dx = kicker ? 0 : (ground(x + reach, z) - ground(x - reach, z)) / (2 * reach);
  return out.set(-dx, 1, -dz).normalize();
}

// Smooth random hills between 0 and 1.
export function hills(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = ease(x - ix);
  const fz = ease(z - iz);
  const near = hash(ix, 7, iz) * (1 - fx) + hash(ix + 1, 7, iz) * fx;
  const far = hash(ix, 7, iz + 1) * (1 - fx) + hash(ix + 1, 7, iz + 1) * fx;
  return near * (1 - fz) + far * fz;
}

export function ease(x) {
  const t = Math.min(Math.max(x, 0), 1);
  return t * t * (3 - 2 * t);
}

function integrate() {
  const table = [0];
  let entry = 0;
  for (let z = FIRST; z < LAST; z += CELL) {
    while (z + CELL / 2 > FALL[entry + 1][0]) entry++;
    const [from, a] = FALL[entry];
    const [to, b] = FALL[entry + 1];
    const angle = a + (b - a) * ease((z + CELL / 2 - from) / (to - from));
    table.push(table[table.length - 1] - Math.tan(angle * DEG) * CELL);
  }
  const atGate = table[Math.round(-FIRST / CELL)];
  return table.map((y) => y - atGate);
}
