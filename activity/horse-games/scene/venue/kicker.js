// The dressing of the kicker: a plywood face and scaffold tower filling the open front under the lip, the giant
// HORSE GAMES banner across it, sponsor boards down its flanks, markers and flags along its top edges, and the posts
// the lip's fire jets stand on.

import { COURSE, centreHeight, ground, kickerHeight } from '../../course.js';
import { SPONSOR_COUNT } from './atlas.js';

const STEEL = '#8d96b8';
const PLY = '#171c52';
const RIGHT = [1, 0, 0];
const UP = [0, 1, 0];

export function dressKicker({ cast, glow, banner, solid }, rect) {
  const { lip, transition, kickerHalfWidth: half } = COURSE;
  const shoulder = half + 0.35;
  const top = kickerHeight(lip);
  const base = centreHeight(lip);
  const tall = top - base;
  const reach = half + 0.4 + tall * 0.3;
  const wall = tall + 1.65;
  const widthAt = (y) => shoulder + ((top - 0.35 - y) / wall) * (reach - shoulder);
  const front = lip + 0.05;

  cast.quad([[-reach, base - 2, front], [reach, base - 2, front], [shoulder, top - 0.35, front], [-shoulder, top - 0.35, front]], PLY);
  cast.quad([[-half - 0.4, top - 0.35, front + 0.02], [half + 0.4, top - 0.35, front + 0.02], [half + 0.4, top + 0.02, front + 0.02], [-half - 0.4, top + 0.02, front + 0.02]], '#ffffff');
  glow.beam([-half - 0.4, top - 0.6, front + 0.5], [half + 0.4, top - 0.6, front + 0.5], 0.3, '#14d8ff', 0.3, 2.6);

  scaffold(cast, { lip, top, base, widthAt, wall, shoulder, reach });
  banners(banner, rect, { lip, top, base, tall, wall });
  edgeLights(glow, { front, top, base, shoulder, reach });
  markers(solid, glow, { transition, lip, half });
  flanks(banner, rect);
  return jetPosts(cast, glow, { lip, top });
}

function scaffold(cast, { lip, top, base, widthAt, wall, shoulder, reach }) {
  const rows = [lip + 0.6, lip + 3.6];
  const xs = [];
  for (let x = -21; x <= 21.01; x += 3) xs.push(Math.round(x * 10) / 10);
  const levels = [];
  for (let y = base; y < top - 1; y += (top - base) / 8) levels.push(y);
  levels.push(top - 0.6);
  const floor = (x) => ground(x, lip + 1) - 0.3;
  const ceiling = (x) => (Math.abs(x) <= shoulder ? top - 0.6 : top - 0.35 - ((Math.abs(x) - shoulder) / (reach - shoulder)) * wall);
  for (const z of rows) {
    for (const x of xs) {
      if (ceiling(x) > floor(x) + 1) cast.beam([x, floor(x), z], [x, ceiling(x), z], 0.2, STEEL);
    }
    for (const y of levels) {
      const span = Math.min(21, widthAt(y));
      cast.beam([-span, y, z], [span, y, z], 0.14, STEEL);
    }
  }
  for (const x of xs) {
    for (const y of levels) {
      if (Math.abs(x) <= Math.min(21, widthAt(y)) && y > floor(x)) cast.beam([x, y, rows[0]], [x, y, rows[1]], 0.12, STEEL);
    }
  }
  levels.slice(0, -1).forEach((y, j) => {
    const next = levels[j + 1];
    xs.slice(0, -1).forEach((x, i) => {
      const x1 = xs[i + 1];
      if (Math.abs(x1) > widthAt(next) || Math.abs(x) > widthAt(next) || y < floor(x) || y < floor(x1)) return;
      cast.beam([x, y, rows[0]], [x1, next, rows[0]], 0.1, STEEL);
      cast.beam([x1, y, rows[0]], [x, next, rows[0]], 0.1, STEEL);
    });
  });
}

function banners(banner, rect, { lip, top, base, tall }) {
  const height = Math.min(10, tall * 0.33);
  banner.panel([0, base + tall * 0.43, lip + 0.85], RIGHT, UP, height * 3, height, '#ffffff', rect('banner'));
  banner.panel([0, top - 2.2, lip + 0.9], RIGHT, UP, 10.4, 2.6, '#ffffff', rect('bigAir'));
}

function edgeLights(glow, { front, top, base, shoulder, reach }) {
  for (const side of [-1, 1]) {
    glow.beam([side * shoulder, top - 0.35, front + 0.5], [side * reach, base - 1, front + 0.5], 0.28, '#ff1f8e', 0.28, 2.4);
  }
}

function markers(solid, glow, { transition, lip, half }) {
  for (let z = transition + 8; z < lip - 2; z += 9) {
    for (const side of [-1, 1]) {
      const at = [side * (half + 0.55), kickerHeight(z) - 1.1, z];
      solid.box([at[0], at[1] + 0.5, at[2]], [0.3, 1.0, 0.3], '#ff8a1a');
      glow.box([at[0], at[1] + 1.1, at[2]], [0.34, 0.2, 0.34], '#ffd21a', 0, 2.2);
    }
  }
  for (let z = transition + 20; z < lip - 4; z += 26) {
    for (const side of [-1, 1]) {
      const x = side * (half + 0.55);
      const y = kickerHeight(z) - 1.1;
      solid.beam([x, y, z], [x, y + 5, z], 0.1, '#e6e8f5');
      solid.pennant([x, y + 5, z], [x, y + 3.9, z], [x, y + 4.45, z + 2.2], side > 0 ? '#ff1f8e' : '#14d8ff');
    }
  }
}

function flanks(banner, rect) {
  const { kickerHalfWidth: half } = COURSE;
  let index = 0;
  for (const [z0, z1] of [[252, 272], [276, 296], [300, 320]]) {
    for (const side of [-1, 1]) {
      const at = (z, s) => {
        const top = kickerHeight(z);
        const bank = half + 0.4 + (top - centreHeight(z)) * 0.3;
        const x = half + 0.35 + s * (bank - half - 0.35);
        const y = top - 0.35 - s * (top - centreHeight(z) + 1.65);
        return [side * (x + 0.25), y, z];
      };
      const drop = 2.4 / (kickerHeight((z0 + z1) / 2) - centreHeight((z0 + z1) / 2) + 1.65);
      const s0 = 0.08;
      const upper = [at(z0, s0), at(z1, s0)];
      const lower = [at(z0, s0 + drop), at(z1, s0 + drop)];
      const rectangle = rect(`sponsor${index++ % SPONSOR_COUNT}`);
      const corners = side > 0 ? [lower[1], lower[0], upper[0], upper[1]] : [lower[0], lower[1], upper[1], upper[0]];
      banner.quad(corners, '#ffffff', rectangle);
    }
  }
}

function jetPosts(cast, glow, { lip, top }) {
  const jets = [];
  for (const side of [-1, 1]) {
    const x = side * 14.9;
    const z = lip - 1.6;
    cast.beam([x, top - 5.4, z], [x, top + 0.5, z], 0.6, '#2a3170', 0.45);
    cast.beam([x - side * 0.5, top - 5, z - 1.5], [x, top - 1, z], 0.18, STEEL);
    cast.box([x, top + 0.75, z], [0.9, 0.5, 0.9], '#ff8a1a');
    glow.box([x, top + 1.02, z], [0.6, 0.08, 0.6], '#ffd21a', 0, 3);
    jets.push([x, top + 1.1, z]);
  }
  return jets;
}
