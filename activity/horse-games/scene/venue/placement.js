// Where the crowd stands on the terraces beside the landing: packed along the fences and thinning away from them, in
// clumps with gaps between, never on top of each other or of a tower. Also the far carpet of flat figures behind them.

import { seededRandom } from '../../../scene/random.js';
import { COURSE, ground, halfWidth, hills } from '../../course.js';

const FIRST_ROW = 4;
const SPACING = 1.1;
const FOCUS = 540;

// Turned toward the middle of the landing, only half as much along the hill as across it.
export const facing = (x, z) => Math.atan2(-x, (FOCUS - z) / 2);

export function scatterTerraces(quality, obstacles) {
  const random = seededRandom(31);
  const taken = new Set();
  const wanted = quality === 'high' ? 2150 : 560;
  const horses = [];
  const fill = [];

  const free = (x, z) => {
    const key = `${Math.round(x / SPACING)},${Math.round(z / SPACING)}`;
    if (taken.has(key) || obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.radius)) return false;
    taken.add(key);
    return true;
  };

  const lowest = COURSE.lip + 14;
  for (let tries = 0; horses.length < wanted && tries < wanted * 30; tries++) {
    const side = random() < 0.5 ? -1 : 1;
    const z = lowest + (COURSE.fence - 6 - lowest) * random() ** 0.8;
    const out = FIRST_ROW + Math.min(40, -Math.log(1 - random() * 0.97) * 12);
    if (hills(z / 28 + side * 5, out / 14) < 0.3) continue;
    const x = side * (halfWidth(z) + out);
    if (!free(x, z)) continue;
    horses.push({ x, y: ground(x, z), z, yaw: facing(x, z) + (random() - 0.5) * 0.7, near: out < 5.5 });
  }

  const carpet = quality === 'high' ? 9000 : 3200;
  for (let tries = 0; fill.length < carpet && tries < carpet * 4; tries++) {
    const side = random() < 0.5 ? -1 : 1;
    const z = lowest + 30 + (COURSE.fence - 10 - lowest - 30) * random();
    const out = 8 + random() * 42;
    const x = side * (halfWidth(z) + out);
    if (hills(z / 60 + side * 3, out / 30) < 0.22 || !free(x, z)) continue;
    fill.push({ x, y: ground(x, z), z });
  }
  return { horses, fill };
}
