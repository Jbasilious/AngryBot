// The snowboard: sidecut, camber and kicked tips, a printed top sheet, a base loud enough to read when it is upside
// down sixty metres up, steel edges, and two bindings. It lies along X, its nose at +X, its top at y = 0 and the
// horse's toes toward +Z.

import { BoxGeometry, BufferGeometry, CanvasTexture, CylinderGeometry, Float32BufferAttribute, Group, Matrix4, Mesh, MeshPhysicalMaterial, SRGBColorSpace, TorusGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seededRandom } from '../../scene/random.js';
import { painted } from '../../scene/sculpt.js';
import { loft } from '../../scene/shape.js';
import { BOOT_SIZE, LEG } from './skeleton.js';

export const BOARD = { length: 2.14, waist: 0.34, tip: 0.4, contact: 1.54, kick: 0.095, thickness: 0.019 };
// Where each foot stands along the board, and how far its toes are turned out.
export const STANCE = { left: { x: 0.36, turn: 0.28 }, right: { x: -0.36, turn: -0.16 } };
export const ANKLE = LEG.ankle[1];

// The half-width of the board and how far it curls up, `x` along it.
function outline(x) {
  const reach = Math.abs(x);
  const contact = BOARD.contact / 2;
  if (reach <= contact) return { half: BOARD.waist / 2 + ((BOARD.tip - BOARD.waist) / 2) * (reach / contact) ** 2, lift: 0 };
  const t = Math.min(1, (reach - contact) / (BOARD.length / 2 - contact));
  return { half: (BOARD.tip / 2) * Math.sqrt(Math.max(0, 1 - t ** 2.4)), lift: BOARD.kick * t ** 1.7 };
}

export function createBoard(look, materials) {
  const board = new Group();
  const { top, base, edge } = deck();
  const finish = { roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2, envMapIntensity: 1.6 };
  const print = (paint) => new MeshPhysicalMaterial({ ...finish, map: printed(paint) });
  add(board, top, print((ctx) => paintTop(ctx, look)));
  add(board, base, print((ctx) => paintBase(ctx, look)));
  add(board, edge, materials.steel);
  const bindings = [];
  for (const { x, turn } of Object.values(STANCE)) {
    bindings.push(binding(look).applyMatrix4(new Matrix4().makeRotationY(turn).setPosition(x, 0, 0)));
  }
  add(board, mergeGeometries(bindings), materials.rubber);
  return board;
}

function add(board, geometry, material) {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  board.add(mesh);
}

function deck() {
  const half = BOARD.length / 2;
  const contact = BOARD.contact / 2;
  const tips = Array.from({ length: 16 }, (_, i) => contact + (half - contact) * Math.sin(((i + 1) / 16) * (Math.PI / 2)));
  const middle = Array.from({ length: 31 }, (_, i) => -contact + (i / 30) * BOARD.contact);
  const xs = [...tips.map((x) => -x).reverse(), ...middle, ...tips];
  const columns = 8;
  const sheet = (y, up) => {
    const positions = [];
    const uvs = [];
    const index = [];
    xs.forEach((x, row) => {
      const { half: width, lift } = outline(x);
      for (let column = 0; column <= columns; column++) {
        const k = (column / columns) * 2 - 1;
        positions.push(x, y + lift, k * width);
        uvs.push(x / BOARD.length + 0.5, 0.5 + ((up ? -1 : 1) * k * width) / BOARD.tip);
        if (row && column) {
          const d = row * (columns + 1) + column;
          const [a, b, c] = [d - columns - 2, d - columns - 1, d - 1];
          index.push(...(up ? [a, b, c, b, d, c] : [a, c, b, b, c, d]));
        }
      }
    });
    return surface(positions, uvs, index);
  };
  const rim = [];
  const index = [];
  for (const side of [1, -1]) {
    xs.forEach((x, row) => {
      const { half: width, lift } = outline(x);
      const at = rim.length / 3;
      rim.push(x, lift, side * width, x, lift - BOARD.thickness, side * width);
      if (row) index.push(...(side > 0 ? [at - 2, at - 1, at, at - 1, at + 1, at] : [at - 2, at, at - 1, at - 1, at, at + 1]));
    });
  }
  return { top: sheet(0, true), base: sheet(-BOARD.thickness, false), edge: surface(rim, null, index) };
}

function surface(positions, uvs, index) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  if (uvs) geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// A binding round a boot whose toes point at +Z: base, heel cup and highback, a strap over the ankle and one over the
// toes.
function binding(look) {
  const black = '#16171b';
  const parts = [
    painted(new BoxGeometry(0.135, 0.022, 0.31).translate(0, 0.012, 0.01), black),
    painted(new CylinderGeometry(0.1, 0.1, 0.008, 30).translate(0, 0.004, 0), '#2b2d33'),
    painted(new CylinderGeometry(0.088, 0.084, 0.07, 24, 1, true, Math.PI / 2, Math.PI).scale(1, 1, 1.1).translate(0, 0.055, -0.055), black),
    painted(new CylinderGeometry(0.091, 0.087, 0.012, 24, 1, true, Math.PI / 2, Math.PI).scale(1, 1, 1.1).translate(0, 0.086, -0.055), look.laces),
  ];
  parts.push(loft([
    { at: [0, 0.07, -0.142], w: 0.076, h: 0.012, color: black, cup: 0.2 },
    { at: [0, 0.15, -0.15], w: 0.084, h: 0.013, color: black, cup: 0.3 },
    { at: [0, 0.24, -0.142], w: 0.08, h: 0.012, color: black, cup: 0.3 },
    { at: [0, 0.31, -0.128], w: 0.055, h: 0.01, color: look.laces, cup: 0.2 },
    { at: [0, 0.335, -0.122], w: 0.03, h: 0.006, color: look.laces },
  ], { radial: 18, steps: 4 }));
  for (const [z, y, reach, width] of [[0.035, 0.085, 0.085, 0.052], [0.14, 0.04, 0.078, 0.034]]) {
    parts.push(painted(new TorusGeometry(reach, 0.007, 6, 22, Math.PI).scale(1, 0.62, width / 0.014).translate(0, y, z), '#24262c'));
    parts.push(painted(new BoxGeometry(0.018, 0.03, width * 0.7).translate(reach + 0.004, y + 0.005, z), look.laces));
  }
  for (const x of [1, -1]) parts.push(painted(new BoxGeometry(0.012, 0.06, 0.16).translate(0.074 * x, 0.045, 0.02), black));
  return mergeGeometries(parts.map((part) => {
    const flat = part.index ? part.toNonIndexed() : part;
    flat.deleteAttribute('uv');
    return flat;
  })).scale(BOOT_SIZE, BOOT_SIZE, BOOT_SIZE);
}

// ---------------------------------------------------------------- the graphics, drawn with the nose to the right

function printed(paint) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  paint(canvas.getContext('2d'));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const FONT = '"Barlow Condensed", "Arial Narrow", Impact, sans-serif';
const ART = { sun: paintSun, bolt: paintBolt, hoof: paintHoof };

function paintTop(ctx, look) {
  const [night, hot, bright, pale] = look.board;
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, 1024, 192);
  ART[look.art](ctx, night, hot, bright, pale);
  ctx.fillStyle = pale;
  ctx.font = `700 60px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [y, text] of [[70, 'HONSE'], [130, 'SNOBORTZ']]) {
    ctx.save();
    ctx.translate(848, y);
    ctx.scale(Math.min(1, 170 / ctx.measureText(text).width), 1);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }
}

// Lettered from tip to tail, the way a base is meant to be read: from below, at a distance.
function paintBase(ctx, look) {
  const [night, hot, bright, pale] = look.board;
  ctx.fillStyle = hot;
  ctx.fillRect(0, 0, 1024, 192);
  ctx.fillStyle = bright;
  for (let x = -200; x < 1100; x += 150) {
    ctx.beginPath();
    ctx.moveTo(x, 192);
    ctx.lineTo(x + 110, 0);
    ctx.lineTo(x + 165, 0);
    ctx.lineTo(x + 55, 192);
    ctx.fill();
  }
  ctx.font = `700 208px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 26;
  ctx.strokeStyle = night;
  ctx.fillStyle = pale;
  ctx.save();
  ctx.translate(512, 106);
  ctx.scale(900 / ctx.measureText('HONSE SNOBORTZ').width, 0.94);
  ctx.strokeText('HONSE SNOBORTZ', 0, 0);
  ctx.fillText('HONSE SNOBORTZ', 0, 0);
  ctx.restore();
}

function paintSun(ctx, night, hot, bright) {
  for (let i = 0; i < 32; i++) {
    ctx.fillStyle = i % 2 ? hot : night;
    ctx.beginPath();
    ctx.moveTo(512, 96);
    ctx.arc(512, 96, 620, (i / 32) * Math.PI * 2, ((i + 1) / 32) * Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = bright;
  ctx.beginPath();
  ctx.arc(512, 96, 74, 0, Math.PI * 2);
  ctx.fill();
  horseHead(ctx, 512, 100, 1.15, night);
}

function paintBolt(ctx, night, hot, bright) {
  ctx.fillStyle = hot;
  ctx.beginPath();
  [[0, 60], [330, 40], [300, 84], [620, 30], [585, 92], [1024, 40], [1024, 130], [660, 168], [690, 118], [350, 170], [380, 120], [0, 150]]
    .forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.fill();
  ctx.strokeStyle = bright;
  ctx.lineWidth = 7;
  ctx.stroke();
  horseHead(ctx, 512, 100, 1.05, night);
}

function paintHoof(ctx, night, hot, bright) {
  const random = seededRandom(9);
  for (let i = 0; i < 26; i++) {
    ctx.save();
    ctx.translate(random() * 1024, random() * 192);
    ctx.rotate(random() * 6.3);
    ctx.strokeStyle = i % 4 ? hot : bright;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(0, 0, 24 + random() * 12, -0.7, Math.PI + 0.7);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = bright;
  ctx.beginPath();
  ctx.arc(512, 96, 80, 0, Math.PI * 2);
  ctx.fill();
  horseHead(ctx, 512, 100, 1.15, night);
}

// A horse's head in profile, `size` times 120 pixels tall.
function horseHead(ctx, x, y, size, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(-34, 56);
  ctx.bezierCurveTo(-40, 14, -30, -22, -4, -42);
  ctx.lineTo(-2, -60);
  ctx.lineTo(12, -42);
  ctx.bezierCurveTo(26, -34, 32, -16, 48, 6);
  ctx.bezierCurveTo(58, 18, 48, 32, 36, 28);
  ctx.bezierCurveTo(24, 24, 16, 16, 4, 14);
  ctx.bezierCurveTo(10, 30, 14, 42, 18, 56);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// The points a hoof can take hold of, by where they are along the board (-1 tail, 1 nose) and on which edge (1 toe,
// -1 heel, 0 the very tip).
export function gripAt(along, edge, out = new Vector3()) {
  const x = (along * BOARD.length) / 2;
  const { half, lift } = outline(x * (edge ? 1 : 0.985));
  return out.set(x, lift, edge * half);
}
