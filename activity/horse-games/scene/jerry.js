// A jerry, modelled about the middle of its belly: a very round child in clothes that do not go together, a jacket that
// has ridden up, every lift ticket it ever had, and a helmet so far back that its goggles never meet it. It faces -Z.

import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, LatheGeometry, MathUtils, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bent, painted } from '../../scene/sculpt.js';
import { KINDS } from '../clutter.js';

const SIDES = [1, -1];
const FRONT = Math.PI;
const UP = new Vector3(0, 1, 0);
const BELLY = { round: 0.87, tall: 0.78, middle: 0 };
const HEAD = { round: 0.38, tall: 0.54, middle: 1.12 };
const MIRROR = ['#ff9a1f', '#e0219a', '#2a5cff'].map((color) => new Color(color));
const HELMET = { radius: 0.47, middle: 1.25, tippedBack: 0.8 };

// `jacket` is its stripes from the hem up.
export const OUTFITS = [
  { jacket: ['#ff1f8e', '#14d8ff', '#ffe21a'], sleeve: '#7a3fe0', pants: '#19c7a8', helmet: '#a6ee2a', trim: '#ff1f8e', skin: '#f2b594', skis: '#ff5ab0', spikes: true },
  { jacket: ['#ff7a12', '#ff7a12', '#f4f1e6'], sleeve: '#ff7a12', pants: '#3f64a0', helmet: '#f4f1e6', trim: '#d8232a', skin: '#e9a67f', skis: '#4fa8ff' },
  { jacket: ['#ffffff', '#d8232a', '#1c3f9e'], sleeve: '#d8232a', pants: '#1c3f9e', helmet: '#d8232a', trim: '#ffffff', skin: '#c98a5e', skis: '#ff4a3d', spikes: true },
  { jacket: ['#8ee000', '#23262e', '#8ee000'], sleeve: '#23262e', pants: '#ff4fa3', helmet: '#ffd21a', trim: '#23262e', skin: '#8a5636', skis: '#b7ff3c' },
  { jacket: ['#6a3fd6', '#ffb000', '#6a3fd6'], sleeve: '#ffb000', pants: '#c9a46a', helmet: '#ff6ac1', trim: '#14d8ff', skin: '#f6c3a5', skis: '#ffc21a' },
];

// A band of the belly or the head from one height to another, standing `out` from it and `puff` more in its middle.
function band({ round, tall, middle }, from, to, color, { out = 0, puff = 0, rows = 3, arc = Math.PI * 2, sides = 16 } = {}) {
  const at = (y) => round * Math.sqrt(Math.max(0, 1 - (y / tall) ** 2));
  const profile = [new Vector2(Math.max(0, at(from) - 0.06), from)];
  for (let i = 0; i <= rows; i++) {
    const y = MathUtils.lerp(from, to, i / rows);
    profile.push(new Vector2(at(y) + out + puff * Math.sin((Math.PI * i) / rows), y));
  }
  profile.push(new Vector2(Math.max(0, at(to) - 0.06), to));
  return painted(new LatheGeometry(profile, sides, FRONT - arc / 2, arc).translate(0, middle, 0), color);
}

function ball(radius, [x, y, z], color, [wide, tall, deep] = [1, 1, 1], round = 8) {
  return painted(new SphereGeometry(radius, round, Math.ceil(round * 0.7)).scale(wide, tall, deep).translate(x, y, z), color);
}

function box([wide, tall, deep], [x, y, z], color, roll = 0) {
  return painted(new BoxGeometry(wide, tall, deep).rotateZ(roll).translate(x, y, z), color);
}

function limb(from, to, thick, color) {
  const start = new Vector3(...from);
  const along = new Vector3(...to).sub(start);
  const length = along.length();
  const turn = new Quaternion().setFromUnitVectors(UP, along.divideScalar(length));
  return painted(new CylinderGeometry(thick, thick, length, 8, 1).translate(0, length / 2, 0).applyQuaternion(turn).translate(...from), color);
}

function belly({ jacket, sleeve, pants, trim }) {
  return [
    band(BELLY, -0.78, -0.26, pants, { rows: 4 }),
    band(BELLY, -0.3, -0.06, '#f4f1ea', { out: -0.015, rows: 1 }),
    band(BELLY, -0.1, 0.16, jacket[0], { out: 0.03, puff: 0.04 }),
    band(BELLY, 0.16, 0.4, jacket[1], { out: 0.03, puff: 0.04 }),
    band(BELLY, 0.4, 0.66, jacket[2], { out: 0.03, puff: 0.04 }),
    band(BELLY, -0.1, 0.64, trim, { out: 0.085, rows: 6, arc: 0.1, sides: 2 }),
    painted(new TorusGeometry(0.4, 0.09, 6, 14).rotateX(Math.PI / 2).translate(0, 0.7, 0), sleeve),
    ...[['#ffffff', -0.15, 0.35], ['#ffe21a', 0.02, -0.12], ['#ff9ad0', 0.17, -0.42]].map(([color, x, roll], i) => box([0.13, 0.2, 0.01], [x, -0.12, -0.96 - 0.012 * i], color, roll)),
  ];
}

function arm(side, { sleeve, trim }) {
  return [
    ball(0.24, [0.7 * side, 0.36, -0.1], sleeve),
    ball(0.2, [0.89 * side, 0.22, -0.28], sleeve),
    limb([0.89 * side, 0.2, -0.28], [1.02 * side, 0.12, -0.42], 0.13, trim),
    ball(0.15, [1.06 * side, 0.1, -0.5], '#23262e', [1, 1.1, 1]),
  ];
}

function leg(side, { pants, trim }) {
  const x = 0.36 * side;
  return [
    limb([x, -0.9, 0], [x, -0.55, 0], 0.21, pants),
    box([0.27, 0.22, 0.48], [x, -0.95, -0.05], '#d9dce2'),
    ...[-0.12, 0.02].map((z) => box([0.29, 0.05, 0.07], [x, -0.87, z], trim)),
  ];
}

function head({ helmet, trim, skin, spikes }) {
  const { radius, middle, tippedBack } = HELMET;
  const worn = (part) => part.rotateX(tippedBack).translate(0, middle, 0);
  const dome = (size) => new SphereGeometry(size, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const on = (x, y, z) => [x, HEAD.middle + y, z];
  return [
    ball(1, on(0, 0, 0), skin, [HEAD.round, HEAD.tall, HEAD.round], 14),
    ...SIDES.flatMap((side) => [ball(0.18, on(0.2 * side, -0.25, -0.2), skin), ball(0.07, on(0.25 * side, -0.24, -0.335), '#ee7f78', [1, 0.8, 0.5], 6)]),
    ball(0.25, on(0, -0.4, -0.12), skin, [1.25, 0.62, 1]),
    ball(0.065, on(0, -0.16, -0.4), '#ee7f78', [1, 1, 1], 6),
    ball(0.1, on(0, -0.31, -0.35), '#5a1420', [1.15, 0.8, 0.5]),
    ...SIDES.map((side) => box([0.06, 0.06, 0.03], on(0.036 * side, -0.27, -0.395), '#ffffff')),
    band(HEAD, -0.07, 0.01, '#23262e', { out: 0.025, rows: 1 }),
    band(HEAD, -0.15, 0.1, trim, { out: 0.06, rows: 2, arc: 2.3, sides: 10 }),
    band(HEAD, -0.11, 0.06, lens, { out: 0.085, rows: 2, arc: 1.9, sides: 10 }),
    painted(new TorusGeometry(0.4, 0.016, 3, 18).scale(1, 1.4, 1).translate(0, HEAD.middle, 0.02), '#23262e'),
    worn(painted(dome(radius), helmet)),
    worn(painted(dome(radius - 0.02).scale(-1, 1, 1), '#15151a')),
    worn(painted(new TorusGeometry(radius - 0.01, 0.028, 4, 16).rotateX(Math.PI / 2), '#15151a')),
    ...(spikes
      ? [-0.9, -0.45, 0, 0.45, 0.9].map((lean) => worn(painted(new ConeGeometry(0.09, 0.26, 6).translate(0, radius + 0.1, 0).rotateX(lean), trim)))
      : [worn(painted(new TorusGeometry(radius - 0.005, 0.025, 4, 12, Math.PI).scale(1, 1, 4).rotateY(Math.PI / 2), trim))]),
  ];
}

// A mirrored lens goes from orange to blue across it.
function lens(colour, { x, y }) {
  const across = x + y - HEAD.middle;
  colour.copy(MIRROR[0]).lerp(MIRROR[1], MathUtils.smoothstep(across, -0.3, 0.12)).lerp(MIRROR[2], MathUtils.smoothstep(across, 0, 0.35));
}

export function jerry(outfit) {
  return mergeGeometries([...belly(outfit), ...head(outfit), ...SIDES.flatMap((side) => [...arm(side, outfit), ...leg(side, outfit)])]);
}

// White, for each pair to be tinted its own colour.
export function ski() {
  const [x, y, z] = KINDS.ski.half;
  const blade = bent(new BoxGeometry(2 * x, 0.04, 2 * z, 1, 1, 12), (point) => {
    const tip = Math.max(0, -point.z / z - 0.7) / 0.3;
    point.y += 0.2 * tip ** 2;
    point.x *= 1 - 0.55 * tip ** 3;
  });
  return mergeGeometries([
    painted(blade, '#ffffff'),
    ...[-0.46, -0.38, 0.5].map((at) => box([2 * x - 0.02, 0.01, 0.05], [0, y - 0.005, at], '#33363f')),
    box([0.15, 0.07, 0.12], [0, 0.05, -0.12], '#23262e'),
    box([0.15, 0.1, 0.14], [0, 0.06, 0.34], '#23262e'),
  ]);
}

export function pole() {
  const [, y] = KINDS.pole.half;
  return mergeGeometries([
    painted(new CylinderGeometry(0.022, 0.014, 2 * y, 6), '#c9ced8'),
    painted(new CylinderGeometry(0.04, 0.034, 0.2, 7).translate(0, y - 0.06, 0), '#23262e'),
    painted(new TorusGeometry(0.07, 0.012, 4, 10).translate(0.05, y - 0.08, 0), '#ff7a12'),
    painted(new CylinderGeometry(0.02, 0.1, 0.04, 9).translate(0, 0.12 - y, 0), '#ff7a12'),
  ]);
}
