// The horse's kit: a helmet made for a person, perched between its ears; a person's goggles, strapped across the front of a
// face whose eyes are round the sides; and snowboard boots. The helmet and goggles are modelled on the head and the boots
// from the ankle (see head.js and skeleton.js).

import {
  BoxGeometry, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, Float32BufferAttribute, MathUtils, Quaternion,
  SRGBColorSpace, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bent, painted, smooth } from '../../scene/sculpt.js';
import { loft } from '../../scene/shape.js';
import { EAR } from './head.js';
import { BOOT_SIZE } from './skeleton.js';

const SHELL = { x: 0.112, y: 0.1, z: 0.13, at: [0, 0.042, -0.02] };

// The glossy shell, cut away under the ears and over the eyes.
export function helmetGeometry(look) {
  const base = new Color(look.helmet);
  const accent = new Color(look.strap);
  const shell = bent(new SphereGeometry(1, 40, 46).rotateZ(Math.PI / 2), (point) => {
    const flat = 1 - 0.07 * smooth(point.y * 2 - 0.6);
    point.set(point.x * SHELL.x, point.y * SHELL.y * flat, point.z * SHELL.z);
    const brim = -0.02 + 0.035 * smooth((point.z + 0.02) / 0.15);
    if (point.y < brim) {
      point.x *= 0.97;
      point.z *= 0.97;
      point.y = brim + (point.y - brim) * 0.12;
    }
    point.x += SHELL.at[0];
    point.y += SHELL.at[1];
    point.z += SHELL.at[2];
  });
  const parts = [painted(shell, (colour, { x, y }) => {
    const stripe = Math.abs(Math.abs(x) - 0.03) < 0.009 && y > 0.02;
    colour.copy(stripe ? accent : base);
  })];
  for (const side of [1, -1]) {
    const [x, y, z] = EAR;
    parts.push(painted(new TorusGeometry(0.042, 0.007, 10, 28).rotateX(Math.PI / 2 - 0.15).rotateZ(-0.62 * side).translate(x * side, y + 0.016, z), '#17181c'));
    for (const back of [-0.07, -0.1]) {
      const vent = onShell(0.045 * side, back);
      const tipped = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), vent.out);
      parts.push(painted(new BoxGeometry(0.014, 0.006, 0.03).applyQuaternion(tipped).translate(...vent.at.toArray()), '#0b0c0f'));
    }
    const strap = new CatmullRomCurve3([[0.106, 0.03, -0.02], [0.111, -0.04, 0], [0.114, -0.1, 0.03], [0.113, -0.16, 0.055], [0.085, -0.232, 0.08], [0.045, -0.258, 0.09], [0, -0.262, 0.09]]
      .map(([sx, sy, sz]) => new Vector3(sx * side, sy, sz)));
    parts.push(painted(new TubeGeometry(strap, 20, 0.007, 6), '#1b1c21'));
  }
  return mergeGeometries(parts.map((part) => plain(part)));
}

// The point of the shell above `x`, `z`, and which way is out of it there.
function onShell(x, z) {
  const back = z - SHELL.at[2];
  const y = SHELL.y * Math.sqrt(1 - (x / SHELL.x) ** 2 - (back / SHELL.z) ** 2);
  const out = new Vector3(x / SHELL.x ** 2, y / SHELL.y ** 2, back / SHELL.z ** 2).normalize();
  return { at: new Vector3(x, y * 0.97 + SHELL.at[1], z), out };
}

// Every part of one mesh must be indexed or not, with the same attributes.
function plain(geometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.deleteAttribute('uv');
  return flat;
}

// The goggles sit on the bone of the forehead: across it from side to side, and down it from under the helmet.
const GOGGLES = { from: 0.125, to: 0.245, wrap: 0.82 };

// A point `k` (-1 to 1) of the way round the face and `down` (0 to 1) the goggles, `off` out from the skull.
function onGoggles(k, down, off) {
  const angle = k * GOGGLES.wrap;
  const z = GOGGLES.from + (GOGGLES.to - GOGGLES.from) * down;
  const w = 0.112 - 0.012 * down * down + off;
  const h = 0.108 - 0.018 * down + off;
  return new Vector3(Math.sin(angle) * w, -0.02 + Math.cos(angle) * h, z - 0.016 * Math.abs(k) ** 3 + 0.012 * (1 - k * k));
}

// Rounded corners: how far down the goggles the rim runs at `k`.
function rim(k) {
  const corner = Math.max(0, (Math.abs(k) - 0.62) / 0.38);
  const inset = 0.34 * (1 - Math.sqrt(Math.max(0, 1 - corner * corner)));
  const nose = 0.2 * Math.exp(-((k / 0.16) ** 2));
  return [inset, 1 - inset - nose];
}

export function lensGeometry({ lens }) {
  const colours = lens.map((colour) => new Color(colour));
  const rows = 12;
  const columns = 36;
  const positions = [];
  const paints = [];
  const index = [];
  const colour = new Color();
  for (let column = 0; column <= columns; column++) {
    const k = (column / columns) * 2 - 1;
    const [top, bottom] = rim(k);
    for (let row = 0; row <= rows; row++) {
      const t = row / rows;
      const bulge = 0.016 * Math.sin(Math.PI * t) ** 0.6 * (1 - k ** 6);
      positions.push(...onGoggles(k, top + (bottom - top) * t, 0.014 + bulge).toArray());
      const shift = Math.min(1, t * 0.75 + 0.35 * Math.abs(k));
      if (shift < 0.5) colour.copy(colours[0]).lerp(colours[1], shift * 2);
      else colour.copy(colours[1]).lerp(colours[2], shift * 2 - 1);
      paints.push(colour.r, colour.g, colour.b);
    }
  }
  for (let column = 0; column < columns; column++) {
    for (let row = 0; row < rows; row++) {
      const a = column * (rows + 1) + row;
      const b = a + rows + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(paints, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// The frame round the lens, and the foam under it.
export function frameGeometry(look) {
  const loop = (off, scale) => {
    const points = [];
    for (let i = 0; i <= 40; i++) points.push(edge((i / 40) * 2 - 1, 0, off, scale));
    for (let i = 40; i >= 0; i--) points.push(edge((i / 40) * 2 - 1, 1, off, scale));
    return new CatmullRomCurve3(points.filter((point, i) => i === 0 || point.distanceTo(points[i - 1]) > 0.002), true);
  };
  return mergeGeometries([
    painted(new TubeGeometry(loop(0.014, 1.02), 160, 0.009, 8, true), look.strap),
    painted(new TubeGeometry(loop(0, 1.04), 160, 0.012, 8, true), '#1a1b20'),
  ].map((part) => plain(part)));
}

function edge(k, bottom, off, scale) {
  const middle = onGoggles(0, 0.5, 0);
  const point = onGoggles(k, rim(k)[bottom], off);
  return point.sub(middle).multiplyScalar(scale).add(middle);
}

// The strap runs from one side of the goggles over the eye, round the back of the helmet and over the other eye, narrowing
// to meet them. `words` is how far round it the middle of its lettering is, and `level` the height its shape is for.
const STRAP = { words: 0.225, half: 0.032, narrow: 0.018, level: 0.04 };
const ROUND_HEAD = [[0.078, 0.06, 0.178], [0.103, 0.058, 0.12], [0.122, 0.044, 0.05], [0.124, 0.04, -0.03], [0.092, 0.048, -0.12]];

export function strapGeometry() {
  const line = new CatmullRomCurve3([...ROUND_HEAD, [0, 0.052, -0.16], ...ROUND_HEAD.map(([x, y, z]) => [-x, y, z]).reverse()].map((point) => new Vector3(...point)));
  const roundAt = (y) => Math.sqrt(1 - ((y - SHELL.at[1]) / SHELL.y) ** 2);
  const columns = 64;
  const rows = 6;
  const positions = [];
  const uvs = [];
  const index = [];
  for (let column = 0; column <= columns; column++) {
    const u = column / columns;
    const middle = line.getPointAt(u);
    const half = MathUtils.lerp(STRAP.narrow, STRAP.half, smooth((Math.min(u, 1 - u) - 0.05) / 0.07));
    for (let row = 0; row <= rows; row++) {
      const v = row / rows;
      const y = middle.y + (v * 2 - 1) * half;
      const round = roundAt(y) / roundAt(STRAP.level);
      positions.push(middle.x * round, y, SHELL.at[2] + (middle.z - SHELL.at[2]) * round);
      uvs.push(u, v);
      if (column === columns || row === rows) continue;
      const a = column * (rows + 1) + row;
      const b = a + rows + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// The words are on it twice, once for each side of the head, as the mane hides the back of it.
export function paintStrap({ strap }) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = strap;
  ctx.fillRect(0, 0, 2048, 160);
  const { r, g, b } = new Color(strap);
  ctx.fillStyle = 0.3 * r + 0.59 * g + 0.11 * b > 0.5 ? '#15171d' : '#ffffff';
  ctx.font = '700 80px "Barlow Condensed", "Arial Narrow", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const middle = 2048 * STRAP.words;
  for (const x of [middle, 2048 - middle]) {
    ctx.fillText('OUTDOOR', x, 72);
    ctx.fillText('MASTURBATOR', x, 143);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// A boot from its ankle, toe toward +Z: a stiff shaft leaning into the shin, a bumped toe, a thick sole.
export function bootGeometry(look) {
  const shell = new Color(look.boots);
  const dark = shell.clone().multiplyScalar(0.62);
  const lace = new Color(look.laces);
  const sole = -0.105;
  const shaft = loft([
    { at: [0, sole + 0.04, -0.035], w: 0.068, h: 0.085, color: shell, square: 0.2 },
    { at: [0, -0.01, -0.03], w: 0.073, h: 0.088, color: shell, square: 0.15 },
    { at: [0, 0.07, -0.012], w: 0.078, h: 0.09, color: shell },
    { at: [0, 0.16, 0.004], w: 0.084, h: 0.094, color: shell },
    { at: [0, 0.19, 0.008], w: 0.08, h: 0.09, color: dark, round: 0.1 },
  ], { radial: 24, steps: 4, paint: (colour, { normal, point }) => { if (normal.z > 0.75 && point.y < 0.17) colour.copy(dark); } });
  const foot = loft([
    { at: [0, sole + 0.052, -0.115], w: 0.058, h: 0.05, color: shell, square: 0.3, round: 0.6 },
    { at: [0, sole + 0.055, -0.05], w: 0.068, h: 0.056, color: shell, square: 0.4 },
    { at: [0, sole + 0.053, 0.05], w: 0.07, h: 0.054, color: shell, square: 0.4 },
    { at: [0, sole + 0.045, 0.13], w: 0.072, h: 0.046, color: dark, square: 0.45 },
    { at: [0, sole + 0.038, 0.185], w: 0.06, h: 0.036, color: dark, square: 0.4, round: 0.7 },
  ], { radial: 22, steps: 4 });
  const tread = loft([
    { at: [0, sole + 0.008, -0.128], w: 0.06, h: 0.014, color: '#e4ddcc', square: 0.6 },
    { at: [0, sole + 0.006, 0.0], w: 0.071, h: 0.014, color: '#e4ddcc', square: 0.7 },
    { at: [0, sole + 0.006, 0.12], w: 0.075, h: 0.014, color: '#e4ddcc', square: 0.7 },
    { at: [0, sole + 0.01, 0.2], w: 0.06, h: 0.014, color: '#e4ddcc', square: 0.5, round: 0.8 },
  ], { radial: 18, steps: 3 });
  const parts = [shaft, foot, tread];
  for (let i = 0; i < 6; i++) {
    const y = 0.15 - i * 0.034;
    const z = 0.1 - 0.004 * i + (i > 3 ? 0.028 * (i - 3) : 0);
    for (const way of [1, -1]) {
      const cross = new CatmullRomCurve3([[-0.044 * way, y, z - 0.026], [0, y - 0.012, z + 0.006], [0.044 * way, y - 0.026, z - 0.02]].map((p) => new Vector3(...p)));
      parts.push(painted(new TubeGeometry(cross, 8, 0.0036, 5), lace));
    }
  }
  for (const side of [1, -1]) {
    parts.push(painted(new CylinderGeometry(0.019, 0.021, 0.013, 18).rotateZ(Math.PI / 2).translate(0.084 * side, 0.075, 0.0), lace));
  }
  return mergeGeometries(parts.map((part) => plain(part))).scale(BOOT_SIZE, BOOT_SIZE, BOOT_SIZE);
}
