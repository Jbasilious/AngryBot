// Small stands on stilts beside the run-in and the kicker's deck, where groups of spectators watch riders go by on
// ground far too steep to stand on.

import { COURSE, ground } from '../../course.js';
import { addStand } from './stands.js';

const RUN_IN = [40, 92, 144, 196];
const KICKER = [276, 302];

export function addBalconies(parts, spots, quality) {
  RUN_IN.forEach((z, i) => balcony(parts, spots, z, 22.5, 7, 2, i, 1));
  if (quality === 'high') KICKER.forEach((z, i) => balcony(parts, spots, z, 27, 9, 3, i + 10, 0));
}

function balcony(parts, spots, z, reach, length, rows, seed, near) {
  for (const side of [-1, 1]) {
    const x = side * reach;
    const uphill = ground(x, z - length / 2 - rows);
    addStand(parts, spots, {
      x, z, yaw: Math.atan2(-x, COURSE.lip + 40 - z), length, rows, depth: 1.2, rise: 0.5, base: uphill + 1.1, stilts: true, near, seed: seed * 2 + (side > 0 ? 1 : 0),
    });
  }
}
