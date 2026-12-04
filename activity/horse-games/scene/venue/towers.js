// The tall things along the landing: floodlight masts with glowing heads, the judges' tower, a TV crane reaching
// over the crowd and the two jumbotron frames. Each one reports the ground it takes, so the crowd keeps off it.

import { ground, halfWidth } from '../../course.js';

const STEEL = '#8d96b8';
const DARK = '#171c52';
const LAMP = '#fff1c9';

// Maps a point (right, up, forward) of a structure standing at (x, z) and facing `yaw` into the world.
function framed(x, y, z, yaw) {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return (right, up, forward) => [x + right * cos + forward * sin, y + up, z - right * sin + forward * cos];
}

const facingCourse = (x, z, toZ) => Math.atan2(-x, toZ - z);

export function addTowers(parts, rect, quality) {
  const halos = [];
  const obstacles = [];
  for (const z of quality === 'high' ? [440, 520, 600, 680, 760, 840] : [470, 620, 770]) {
    for (const side of [-1, 1]) floodlight(parts, side * (halfWidth(z) + 16), z, halos, obstacles);
  }
  judges(parts, rect, obstacles);
  crane(parts, obstacles);
  return { halos, obstacles };
}

function floodlight({ solid, glow }, x, z, halos, obstacles) {
  const yaw = facingCourse(x, z, z - 40);
  const y = ground(x, z);
  const at = framed(x, y, z, yaw);
  solid.beam([x, y - 1, z], [x, y + 33, z], 1.3, STEEL, 0.6);
  solid.box(at(0, 35.2, 0.3), [9, 5.6, 0.6], DARK, yaw);
  solid.beam(at(0, 32, 0), at(0, 35, 0.3), 0.4, STEEL);
  for (const row of [-1.8, 0, 1.8]) {
    for (const column of [-3.3, -1.1, 1.1, 3.3]) glow.box(at(column, 35.2 + row, 0.8), [1.8, 1.5, 0.5], LAMP, yaw, 4);
  }
  halos.push({ at: at(0, 35.2, 2), size: 34, color: [1, 0.86, 0.6] });
  obstacles.push({ x, z, radius: 3 });
}

function judges({ solid, glow, banner }, rect, obstacles) {
  const x = -(halfWidth(600) + 26);
  const z = 600;
  const yaw = facingCourse(x, z, z);
  const y = ground(x, z);
  const at = framed(x, y, z, yaw);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    solid.beam(at(a * 4.6, -1, b * 4.2), at(a * 3.6, 11, b * 3.2), 0.5, STEEL);
  }
  for (const level of [0, 5]) {
    for (const side of [-1, 1]) {
      solid.beam(at(-4 + (level ? 0.4 : 0), level + 0.5, side * 4), at(4 - (level ? 0.4 : 0), level + 5.5, side * 4), 0.16, STEEL);
      solid.beam(at(4 - (level ? 0.4 : 0), level + 0.5, side * 4), at(-4 + (level ? 0.4 : 0), level + 5.5, side * 4), 0.16, STEEL);
    }
  }
  solid.box(at(0, 11.2, 0), [9.6, 0.4, 8.6], DARK, yaw);
  solid.box(at(0, 12.9, -0.4), [8.8, 3, 7.4], '#e9ecf7', yaw);
  glow.box(at(0, 13.1, 3.35), [8.2, 1.7, 0.1], '#ffe9b0', yaw, 1.5);
  solid.box(at(0, 14.7, 0), [10.8, 0.4, 9.4], '#14d8ff', yaw);
  const sign = at(0, 9.6, 4.45);
  banner.panel(sign, [Math.cos(yaw), 0, -Math.sin(yaw)], [0, 1, 0], 8.4, 2.1, '#ffffff', rect('judges'));
  for (const side of [-1, 1]) {
    solid.beam(at(side * 4.8, 14.9, 4), at(side * 4.8, 20, 4), 0.12, '#e6e8f5');
    solid.pennant(at(side * 4.8, 20, 4), at(side * 4.8, 18.6, 4), at(side * 4.8 + side * 3, 19.3, 4), side > 0 ? '#ff1f8e' : '#ffd21a');
  }
  obstacles.push({ x, z, radius: 9 });
}

function crane({ solid, glow }, obstacles) {
  const z = 470;
  const x = halfWidth(z) + 26;
  const yaw = facingCourse(x, z, z);
  const y = ground(x, z);
  const at = framed(x, y, z, yaw);
  solid.box(at(0, 1.1, 0), [3.2, 1.5, 7.5], '#ff8a1a', yaw);
  solid.box(at(0, 0.5, 2.6), [3.6, 0.9, 1.3], '#0b1033', yaw);
  solid.box(at(0, 0.5, -2.6), [3.6, 0.9, 1.3], '#0b1033', yaw);
  solid.box(at(0, 3.2, 0.5), [1.4, 3.4, 1.4], STEEL, yaw);
  solid.beam(at(0, 5.0, -4), at(0, 12.5, 19), 0.9, '#ffd21a', 0.5);
  solid.beam(at(0, 3.5, 0.5), at(0, 8.6, 9), 0.3, STEEL);
  solid.box(at(0, 4.2, -5), [2.6, 2.2, 2.6], DARK, yaw);
  solid.box(at(0, 12, 19.6), [1.8, 1.4, 2.4], '#0b1033', yaw);
  glow.box(at(0, 12.1, 20.9), [0.5, 0.5, 0.12], '#ff3b2f', yaw, 4);
  obstacles.push({ x, z, radius: 8 });
}

export const SCREEN = { width: 30, height: 16.9, base: 8 };

export function addScreenFrames({ solid }, spots, obstacles) {
  const { width, height, base } = SCREEN;
  return spots.map(({ x, z }) => {
    const yaw = facingCourse(x, z, z - 330);
    const at = framed(x, ground(x, z), z, yaw);
    for (const side of [-1, 1]) {
      solid.beam(at(side * width * 0.36, -1, -2.2), at(side * width * 0.36, base + 1, -0.6), 1.6, STEEL);
      solid.beam(at(side * width * 0.36, -1, -2.2), at(side * width * 0.2, base + height * 0.6, -0.6), 0.6, STEEL);
    }
    solid.box(at(0, base + height / 2 + 0.7, -0.35), [width + 1.6, height + 1.4, 0.5], '#07091f', yaw);
    solid.box(at(0, base - 0.1, -0.7), [width + 1, 0.9, 1], STEEL, yaw);
    obstacles.push({ x, z, radius: 18 });
    return { at, yaw };
  });
}
