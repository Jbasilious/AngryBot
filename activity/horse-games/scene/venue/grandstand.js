// The grandstand behind the end fence: a curved bank of raked rows, nine of them, under a long roof edged with lights,
// sponsor boards and flags, and packed with spectators.

import { COURSE, ground } from '../../course.js';
import { addStand } from './stands.js';
import { SPONSOR_COUNT } from './atlas.js';

const SEGMENTS = 7;
const LENGTH = 18.4;
const FRONT = COURSE.fence + 12;
const RADIUS = 450;
const STEEL = '#8d96b8';

export function dressGrandstand(parts, rect, spots, quality) {
  const rows = quality === 'high' ? 9 : 6;
  for (let j = 0; j < SEGMENTS; j++) {
    const x = (j - (SEGMENTS - 1) / 2) * LENGTH;
    const z = FRONT - (x * x) / (2 * RADIUS);
    const yaw = Math.atan2(-x, FRONT - RADIUS - z);
    const base = ground(x, z) + 1.4;
    addStand(parts, spots, { x, z, yaw, length: LENGTH, rows, rise: 0.55, depth: 1.15, base, fullness: quality === 'high' ? 0.92 : 0.58, near: 1, seed: 100 + j });
    roof(parts, rect, { x, z, yaw, rows, base, j });
  }
}

function roof({ solid, glow, banner }, rect, { x, z, yaw, rows, base, j }) {
  const forward = [Math.sin(yaw), Math.cos(yaw)];
  const right = [Math.cos(yaw), -Math.sin(yaw)];
  const deep = rows * 1.15;
  const height = base + rows * 0.55 + 4.6;
  const at = (back, along, up) => [x - forward[0] * back + right[0] * along, up, z - forward[1] * back + right[1] * along];
  const middle = at(deep / 2 - 1.8, 0, height);
  solid.box(middle, [LENGTH + 0.2, 0.5, deep + 3.6], '#e6e8f5', yaw);
  solid.box(at(deep / 2 - 1.8, 0, height + 0.3), [LENGTH + 0.2, 0.1, deep + 3.7], '#171c52', yaw);
  for (const along of [-LENGTH / 2 + 0.3, LENGTH / 2 - 0.3]) {
    const back = at(deep + 0.4, along, 0);
    solid.beam([back[0], ground(back[0], back[2]) - 0.5, back[2]], [back[0], height, back[2]], 0.7, STEEL);
    const front = at(-1.5, along, height - 0.3);
    solid.beam([back[0], height - 3, back[2]], front, 0.25, STEEL);
  }
  const edge = at(-1.7, 0, height - 0.45);
  glow.box(edge, [LENGTH, 0.14, 0.14], j % 2 ? '#14d8ff' : '#ff1f8e', yaw, 2.6);
  const fascia = at(-1.85, 0, height - 1.6);
  banner.panel([fascia[0], fascia[1], fascia[2]], [right[0], 0, right[1]], [0, 1, 0], LENGTH, 2.3, '#ffffff', rect(`sponsor${(j * 4 + 2) % SPONSOR_COUNT}`));
  for (const along of [-LENGTH / 4, LENGTH / 4]) {
    const foot = at(deep / 2, along, height + 0.3);
    solid.beam(foot, [foot[0], foot[1] + 7, foot[2]], 0.12, '#e6e8f5');
    solid.pennant([foot[0], foot[1] + 7, foot[2]], [foot[0], foot[1] + 5.6, foot[2]], [foot[0] - forward[0] * 3, foot[1] + 6.3, foot[2] - forward[1] * 3], j % 2 ? '#ffd21a' : '#ff1f8e');
  }
}
