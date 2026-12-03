// A raked stand: rows of seats, each higher than the one in front, with spectators in them. Used for the grandstand
// behind the end fence and, on stilts, for the little balconies beside the start, the run-in and the kicker.

import { seededRandom } from '../../../scene/random.js';
import { ground } from '../../course.js';

const SEAT = ['#1d2570', '#27308a'];
const STEEL = '#8d96b8';

// A stand `length` wide, its middle front at (x, z), facing the way `yaw` points. Row k is `k * depth` behind the
// front and `base + k * rise` high. `stilts` holds it up on poles from sloping ground instead of building it solid.
export function addStand(parts, spots, options) {
  const { x, z, yaw, length, rows, depth = 1.15, rise = 0.5, base, stilts = false, fullness = 0.9, near = 0, seed = 1 } = options;
  const random = seededRandom(seed);
  const forward = [Math.sin(yaw), Math.cos(yaw)];
  const right = [Math.cos(yaw), -Math.sin(yaw)];
  const at = (k, along) => [x - forward[0] * (k * depth + depth / 2) + right[0] * along, z - forward[1] * (k * depth + depth / 2) + right[1] * along];

  for (let k = 0; k < rows; k++) {
    const top = base + k * rise;
    const [cx, cz] = at(k, 0);
    const lowest = Math.min(ground(...at(k, -length / 2)), ground(...at(k, length / 2)), ground(cx, cz)) - 0.5;
    if (stilts) {
      parts.solid.box([cx, top - 0.12, cz], [length, 0.24, depth], SEAT[k % 2], yaw);
      for (const along of [-length / 2 + 0.3, 0, length / 2 - 0.3]) {
        const [px, pz] = at(k, along);
        parts.solid.beam([px, ground(px, pz) - 0.3, pz], [px, top - 0.24, pz], 0.2, STEEL);
      }
    } else {
      parts.solid.box([cx, (lowest + top) / 2, cz], [length, top - lowest, depth], SEAT[k % 2], yaw);
    }
    for (let along = -length / 2 + 0.55; along < length / 2 - 0.3; along += 1.0) {
      if (random() > fullness) continue;
      const [px, pz] = at(k, along + (random() - 0.5) * 0.2);
      spots.push({ x: px, y: top, z: pz, yaw: yaw + (random() - 0.5) * 0.5, near: k < near });
    }
  }
  const [fx, fz] = [x + forward[0] * 0.1, z + forward[1] * 0.1];
  parts.solid.box([fx, base + 0.6, fz], [length, 0.1, 0.1], '#ffd21a', yaw);
  for (const along of [-length / 2, length / 2]) {
    parts.solid.beam([fx + right[0] * along, base - 0.1, fz + right[1] * along], [fx + right[0] * along, base + 0.9, fz + right[1] * along], 0.12, STEEL);
  }
}
