// The fences either side of the run-in and the landing, hung with sponsor boards facing the course, and the padded
// wall across the end of the stadium floor.

import { COURSE, ground, halfWidth } from '../../course.js';
import { SPONSOR_COUNT } from './atlas.js';

const POST = '#2a3170';
const RAIL = '#e6e8f5';
const PAD = '#0e1450';
const BOARD = 8;
const HEIGHT = 1.35;

export function addFences({ solid, banner }, rect, quality) {
  let sponsor = 0;
  const line = (side, z0, z1, offset) => {
    const at = (z) => {
      const x = side * (halfWidth(z) + offset);
      return [x, ground(x, z), z];
    };
    const post = (a) => solid.beam([a[0], a[1] - 0.4, a[2]], [a[0], a[1] + HEIGHT, a[2]], 0.18, POST);
    for (let z = z0; z < z1; z += BOARD) {
      const a = at(z);
      const b = at(Math.min(z + BOARD, z1));
      const stops = quality === 'high' ? [a, at(z + BOARD / 2), b] : [a, b];
      stops.forEach((from, i) => {
        post(from);
        if (i < stops.length - 1) {
          const to = stops[i + 1];
          solid.beam([from[0], from[1] + HEIGHT, from[2]], [to[0], to[1] + HEIGHT, to[2]], 0.1, RAIL);
          solid.beam([from[0], from[1] + 0.3, from[2]], [to[0], to[1] + 0.3, to[2]], 0.5, PAD);
        }
      });
      const inset = side * 0.28;
      const low = [a[0] - inset, a[1] + 0.35, a[2]];
      const high = [a[0] - inset, a[1] + 1.25, a[2]];
      const farLow = [b[0] - inset, b[1] + 0.35, b[2]];
      const farHigh = [b[0] - inset, b[1] + 1.25, b[2]];
      const corners = side > 0 ? [low, farLow, farHigh, high] : [farLow, low, high, farHigh];
      banner.quad(corners, '#ffffff', rect(`sponsor${sponsor++ % SPONSOR_COUNT}`));
    }
  };
  for (const side of [-1, 1]) {
    line(side, COURSE.deck, 262, 1.5);
    line(side, COURSE.lip + 4, COURSE.fence, 2);
  }
  endWall(solid, banner, rect);
}

function endWall(solid, banner, rect) {
  const z = COURSE.fence;
  const span = halfWidth(z) + 4;
  let sponsor = 0;
  for (let x = span - 3; x > -span - 3; x -= 6) {
    const y = ground(x, z);
    solid.box([x, y + 0.75, z + 0.3], [6, 1.5, 0.6], PAD);
    solid.box([x, y + 1.55, z + 0.3], [6, 0.12, 0.7], '#ffd21a');
    banner.panel([x, y + 0.8, z - 0.02], [-1, 0, 0], [0, 1, 0], 5.6, 0.7, '#ffffff', rect(`sponsor${sponsor++ % SPONSOR_COUNT}`));
  }
}
