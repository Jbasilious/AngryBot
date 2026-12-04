// The start: a gantry over the deck reading HORSE GAMES with BIG AIR hung under it, a backdrop behind the deck, flags,
// the start gate's hut and a stand each side. Nothing solid stands in the middle of the deck below the gantry.

import { COURSE, ground } from '../../course.js';
import { addStand } from './stands.js';

const STEEL = '#8d96b8';
const GANTRY_Z = -3;
const POST_X = 20.5;
const LOW = 8.7;
const HIGH = 13.2;

export function dressStart(parts, rect, spots) {
  gantry(parts, rect);
  backdrop(parts, rect);
  flags(parts);
  hut(parts);
  for (const side of [-1, 1]) {
    const x = side * 24.5;
    addStand(parts, spots, {
      x, z: -16, yaw: -side * Math.PI / 2, length: 16, rows: 4, rise: 0.55, base: ground(x, -16) + 0.9, near: 2, seed: 7 + side,
    });
  }
}

function gantry({ cast, glow, banner }, rect) {
  const z = GANTRY_Z;
  for (const side of [-1, 1]) {
    const x = side * POST_X;
    const foot = ground(x, z) - 0.5;
    for (const dz of [-0.9, 0.9]) cast.beam([x, foot, z + dz], [x, HIGH + 0.4, z + dz], 0.5, STEEL);
    cast.beam([x, foot + 6, z - 0.9], [x, foot + 6, z + 0.9], 0.18, STEEL);
    cast.beam([x, foot, z - 0.9], [x, HIGH, z + 0.9], 0.18, STEEL);
    cast.beam([x, HIGH + 0.4, z], [x, HIGH + 7, z], 0.12, '#e6e8f5');
    cast.pennant([x, HIGH + 7, z], [x, HIGH + 5.4, z], [x, HIGH + 6.2, z - 3], side > 0 ? '#ff1f8e' : '#14d8ff');
  }
  for (const dz of [-0.9, 0.9]) {
    cast.beam([-POST_X, LOW, z + dz], [POST_X, LOW, z + dz], 0.3, STEEL);
    cast.beam([-POST_X, HIGH, z + dz], [POST_X, HIGH, z + dz], 0.3, STEEL);
  }
  for (let x = -POST_X; x < POST_X; x += 3) {
    const flip = Math.round((x + POST_X) / 3) % 2;
    cast.beam([x, flip ? LOW : HIGH, z + 0.9], [x + 3, flip ? HIGH : LOW, z + 0.9], 0.14, STEEL);
    cast.beam([x, LOW, z - 0.9], [x, HIGH, z - 0.9], 0.14, STEEL);
  }
  banner.panel([0, (LOW + HIGH) / 2, z - 1.2], [-1, 0, 0], [0, 1, 0], 24, 4, '#ffffff', rect('arch'));
  banner.panel([0, LOW - 1.7, z - 1.0], [-1, 0, 0], [0, 1, 0], 11, 2.75, '#ffffff', rect('bigAir'));
  glow.beam([-POST_X, LOW - 0.25, z - 1.1], [POST_X, LOW - 0.25, z - 1.1], 0.16, '#14d8ff', 0.16, 2.6);
  glow.beam([-POST_X, HIGH + 0.25, z - 1.1], [POST_X, HIGH + 0.25, z - 1.1], 0.16, '#ff1f8e', 0.16, 2.6);
}

function backdrop({ cast, banner }, rect) {
  const z = COURSE.deck - 2;
  const y = ground(0, z);
  cast.box([0, y + 4.5, z - 0.4], [40, 9, 0.6], '#171c52');
  banner.panel([0, y + 4.5, z - 0.07], [1, 0, 0], [0, 1, 0], 24, 8, '#ffffff', rect('banner'));
  for (const x of [-18, -9, 9, 18]) cast.beam([x, y, z - 1.4], [x, y + 9.5, z - 0.4], 0.35, STEEL);
}

function flags({ solid }) {
  for (const side of [-1, 1]) {
    for (let z = -24; z <= -8; z += 4) {
      const x = side * 19.4;
      const y = ground(x, z);
      solid.beam([x, y - 0.3, z], [x, y + 7, z], 0.12, '#e6e8f5');
      solid.pennant([x, y + 7, z], [x, y + 5.6, z], [x, y + 6.3, z + 3], (z / 4) % 2 ? '#ffd21a' : '#ff1f8e');
    }
  }
}

function hut({ solid, glow }) {
  const x = -27;
  const z = -5;
  const y = ground(x, z);
  solid.box([x, y + 1.6, z], [4, 3.2, 5], '#e9ecf7', Math.PI / 2);
  solid.box([x, y + 3.35, z], [4.8, 0.3, 5.8], '#14d8ff', Math.PI / 2);
  glow.box([x + 2.02, y + 1.8, z], [0.05, 1.1, 3.2], '#ffe9a8', 0, 1.8);
}
