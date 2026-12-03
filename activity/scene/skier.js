// Jerry: a grown man on skis, going far too fast, in a jacket from 1986, jeans he had to lie down to get into, and a
// helmet so far back that there is more forehead than goggles. Flying along +Z, +Y up, laid out over his skis.

import {
  BoxGeometry, CanvasTexture, Color, Float32BufferAttribute, Group, LatheGeometry, MathUtils, Mesh, MeshStandardMaterial, RepeatWrapping,
  SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, rod } from './kit.js';
import { seededRandom } from './random.js';
import { bent, hash, painted, smooth } from './sculpt.js';
import { loft } from './shape.js';
import { between, mirrored, onSide } from './skeleton.js';

const PINK = '#ff1f86';
const TEAL = '#0fd3cb';
const YELLOW = '#ffe317';
const PURPLE = '#5f25d6';
const INK = '#16131f';
const PALE = '#f6d8c5';
const SUNBURN = '#dd6f52';
const HAIR = '#5a381c';
const LENS = ['#ffb01f', '#ff2f7d', '#3a3cff'].map((colour) => new Color(colour));

// Where he bends. Joints off the middle are his left side's.
const WAIST = [0, 0.03, 0.06];
const NECK = [0, 0.26, 0.64];
const SHOULDER = [0.2, 0.18, 0.53];
const ELBOW = [0.35, 0.16, 0.27];
const WRIST = [0.4, 0.13, 0.02];
const HIP = [0.085, -0.04, -0.06];
const KNEE = [0.11, -0.22, -0.41];
const ANKLE = [0.115, -0.45, -0.74];
const SOLE = -0.585;
const SKI = { length: 2.05, wide: 0.085, thick: 0.016, ahead: 0.16, splay: 0.07, pitch: 0.1 };

// His head, about its own middle: `round` is its depth, and `narrow` how much less wide than deep it is.
const HEAD = { at: [0, 0.385, 0.76], tall: 0.182, round: 0.114, narrow: 0.8 };
const GOGGLES = { bottom: -0.032, top: 0.046 };
const HELMET = { radius: 0.124, at: [0, 0.07, -0.05], tippedBack: -0.96 };

let pattern = null;

// Returns { root, mullet, parts }, the parts being what he comes to pieces in: each a group at the joint it hangs from, with
// `torn`, how thick it is at the joint. He is only modelled once, and they are all copies of that.
export function createSkier() {
  pattern ??= model();
  const root = pattern.root.clone();
  return { root, mullet: root.getObjectByName('mullet'), parts: pattern.parts.map((part, n) => ({ ...part, group: root.children[n] })) };
}

function model() {
  const { nylon, denim, skin, gloss, lens, topSheet, edge, base } = createWardrobe();
  const root = new Group();
  const part = (name, at, torn, ...meshes) => {
    const group = new Group();
    group.position.set(...at);
    for (const [geometry, material] of meshes) {
      const mesh = new Mesh(geometry.translate(-at[0], -at[1], -at[2]), material);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    root.add(group);
    return { name, group, torn };
  };

  const face = new Group();
  face.position.set(...HEAD.at.map((v, n) => v - NECK[n]));
  for (const [geometry, material] of [[mergeGeometries(headParts()), skin], [mergeGeometries([...goggleParts(), ...helmetParts()]), gloss], [lensPart(), lens]]) {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = true;
    face.add(mesh);
  }
  const mullet = new Group();
  mullet.name = 'mullet';
  mullet.position.set(0, -0.02, -0.08);
  mullet.add(new Mesh(mulletPart(), skin));
  face.add(mullet);

  const head = part('head', NECK, 0.055, [neckPart(), skin]);
  head.group.add(face);
  const parts = [
    head,
    part('trunk', WAIST, 0.12,
      [jacketBody(), nylon], [jeansSeat(), denim], [mergeGeometries(trunkTrimmings()), skin]),
  ];
  for (const side of [1, -1]) {
    const on = (point) => onSide(point, side);
    parts.push(
      part('arm', on(SHOULDER), 0.06, [sleeve(side), nylon], [mitten(side), gloss]),
      part('pole', on(WRIST), 0, [pole(side), gloss]),
      part('thigh', on(HIP), 0.085, [thigh(side), denim]),
      part('shin', on(KNEE), 0.05, [shin(side), denim], [mergeGeometries(bootParts(side)), gloss]),
    );
    const ski = part('ski', on([ANKLE[0], SOLE, ANKLE[2]]), 0);
    const blade = new Mesh(skiBlade(), [edge, edge, topSheet, base, edge, edge]);
    const binding = new Mesh(mergeGeometries(bindingParts()), gloss);
    blade.castShadow = true;
    ski.group.add(blade, binding);
    ski.group.rotation.set(-SKI.pitch, side * SKI.splay, 0, 'YXZ');
    parts.push(ski);
  }
  return { root, parts };
}

// ---------------------------------------------------------------- clothes

// A loft of `radial` by `steps`, with its texture going once round it, from his left over his back, and once along it.
function wrapped(sections, radial, steps) {
  const geometry = loft(sections.map((section) => ({ color: '#ffffff', ...section })), { radial, steps });
  const rows = (sections.length - 1) * steps + 1;
  const index = [...geometry.index.array];
  const flat = geometry.toNonIndexed().deleteAttribute('color');
  const uv = [];
  for (let i = 0; i < index.length; i += 3) {
    const corners = index.slice(i, i + 3);
    const rim = corners.filter((n) => n < rows * radial).map((n) => (n % radial) / radial);
    const seam = Math.max(...rim) - Math.min(...rim) > 0.5;
    for (const n of corners) {
      const onRim = n < rows * radial;
      const around = onRim ? (n % radial) / radial : rim[0];
      uv.push(around + (seam && around < 0.5 ? 1 : 0), onRim ? Math.floor(n / radial) / (rows - 1) : n - rows * radial);
    }
  }
  flat.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return flat;
}

function jacketBody() {
  return wrapped([
    { at: [0, 0.052, 0.14], w: 0.158, h: 0.112, round: 0.1 },
    { at: [0, 0.06, 0.165], w: 0.17, h: 0.124 },
    { at: [0, 0.085, 0.22], w: 0.222, h: 0.172 },
    { at: [0, 0.135, 0.36], w: 0.24, h: 0.18, strands: 0.004 },
    { at: [0, 0.185, 0.5], w: 0.25, h: 0.165, square: 0.2 },
    { at: [0, 0.228, 0.595], w: 0.18, h: 0.13 },
    { at: [0, 0.26, 0.645], w: 0.094, h: 0.09 },
    { at: [0, 0.287, 0.69], w: 0.098, h: 0.094, round: 0.05 },
  ], 40, 5);
}

function sleeve(side) {
  const upper = (t) => between(SHOULDER, ELBOW, t);
  const lower = (t) => between(ELBOW, WRIST, t);
  return wrapped(mirrored([
    { at: upper(-0.25), w: 0.07, h: 0.075 },
    { at: upper(0.1), w: 0.096, h: 0.1 },
    { at: upper(0.55), w: 0.088, h: 0.092, strands: 0.005 },
    { at: upper(0.98), w: 0.07, h: 0.072, strands: 0.006 },
    { at: lower(0.4), w: 0.078, h: 0.078, strands: 0.005 },
    { at: lower(0.8), w: 0.064, h: 0.064 },
    { at: lower(0.92), w: 0.042, h: 0.042, round: 0.2 },
  ], side), 20, 4);
}

function jeansSeat() {
  const seat = wrapped([
    { at: [0, -0.085, -0.13], w: 0.085, h: 0.06, round: 0.5 },
    { at: [0, -0.062, -0.085], w: 0.145, h: 0.105 },
    { at: [0, -0.035, -0.03], w: 0.158, h: 0.12, ridge: -0.035 },
    { at: [0, -0.005, 0.03], w: 0.146, h: 0.106, ridge: -0.02 },
    { at: [0, 0.012, 0.07], w: 0.138, h: 0.098, round: 0.1 },
  ], 32, 5);
  const cheeks = [1, -1].map((side) => {
    const cheek = new SphereGeometry(1, 20, 16).scale(0.076, 0.07, 0.094).rotateX(0.35).translate(0.07 * side, 0.012, -0.075);
    return cheek.toNonIndexed();
  });
  return mergeGeometries([seat, ...cheeks]);
}

function thigh(side) {
  const along = (t) => between(HIP, KNEE, t);
  return wrapped(mirrored([
    { at: along(-0.12), w: 0.07, h: 0.08 },
    { at: along(0.06), w: 0.088, h: 0.1 },
    { at: along(0.35), w: 0.083, h: 0.092 },
    { at: along(0.7), w: 0.066, h: 0.07 },
    { at: along(0.94), w: 0.054, h: 0.058, strands: 0.002 },
    { at: along(1.02), w: 0.053, h: 0.056 },
  ], side), 24, 5);
}

// Stretched over the calf, and pulled down over the top of the boot, where no trouser leg belongs.
function shin(side) {
  const along = (t) => between(KNEE, ANKLE, t);
  return wrapped(mirrored([
    { at: along(-0.04), w: 0.052, h: 0.055 },
    { at: along(0.1), w: 0.053, h: 0.056, strands: 0.002 },
    { at: along(0.32), w: 0.059, h: 0.067 },
    { at: along(0.6), w: 0.05, h: 0.054 },
    { at: along(0.72), w: 0.07, h: 0.074, strands: 0.004 },
    { at: along(0.82), w: 0.084, h: 0.088, strands: 0.005 },
    { at: along(0.86), w: 0.086, h: 0.09, round: 0.05 },
  ], side), 24, 5);
}

// A strip of belly where the jacket has ridden up, the belt holding the jeans on, the bumbag, and every lift ticket he has had.
function trunkTrimmings() {
  const belly = loft([
    { at: [0, 0.005, 0.05], w: 0.134, h: 0.095, color: PALE },
    { at: [0, 0.035, 0.1], w: 0.14, h: 0.1, color: PALE },
    { at: [0, 0.055, 0.15], w: 0.14, h: 0.1, color: PALE },
  ], { radial: 24, steps: 3 });
  const belt = loft([
    { at: [0, 0.006, 0.052], w: 0.145, h: 0.104, color: '#3a2212', round: 0.02 },
    { at: [0, 0.018, 0.078], w: 0.144, h: 0.103, color: '#3a2212', round: 0.02 },
  ], { radial: 28, steps: 1 });
  const buckle = painted(box(0.075, 0.012, 0.045, 0, -0.092, 0.062), '#e0b23c');
  const bag = loft([
    { at: [0, -0.06, 0.07], w: 0.07, h: 0.035, color: YELLOW, square: 0.4 },
    { at: [0, -0.078, 0.12], w: 0.095, h: 0.05, color: YELLOW, square: 0.5 },
    { at: [0, -0.05, 0.18], w: 0.07, h: 0.035, color: YELLOW, square: 0.4 },
  ], { radial: 16, steps: 3 });
  const zip = painted(box(0.13, 0.006, 0.008, 0, -0.127, 0.12), INK);
  const tickets = [['#ffffff', 0.5, 0.1], [YELLOW, 0.25, 0.02], ['#9ff0ff', 0.05, -0.06]].map(([colour, lift, yaw], n) => (
    painted(new BoxGeometry(0.062, 0.002, 0.1).translate(0, 0, -0.055).rotateX(lift).rotateY(yaw).translate(0.115, -0.03 - 0.006 * n, 0.15), colour)
  ));
  return [belly, belt, buckle, bag, zip, ...tickets];
}

function mitten(side) {
  return mergeGeometries([
    loft(mirrored([
      { at: between(ELBOW, WRIST, 0.86), w: 0.05, h: 0.05, color: INK },
      { at: WRIST, w: 0.046, h: 0.052, color: INK },
      { at: [0.407, 0.12, -0.05], w: 0.042, h: 0.058, color: PINK },
      { at: [0.41, 0.11, -0.1], w: 0.034, h: 0.046, color: PINK },
    ], side), { radial: 14, steps: 3 }),
    painted(new SphereGeometry(1, 10, 8).scale(0.018, 0.022, 0.034).translate(side * 0.368, 0.12, -0.04), PINK),
  ]);
}

// ---------------------------------------------------------------- his gear

function pole(side) {
  const at = (t) => new Vector3(...onSide(between([0.4, 0.14, 0.06], [0.52, 0.02, -1.15], t), side));
  return mergeGeometries([
    painted(rod(at(0), at(0.14), 0.016, 10), INK),
    painted(rod(at(0.14), at(1), 0.009, 8), '#d4d8de'),
    painted(rod(at(0.93), at(0.945), 0.052, 14), YELLOW),
  ]);
}

// Rear-entry, and white once.
function bootParts(side) {
  const [x, , z] = ANKLE;
  const shell = loft(mirrored([
    { at: [x, SOLE + 0.055, z - 0.12], w: 0.052, h: 0.05, color: '#f3f0ea', square: 0.3, round: 0.4 },
    { at: [x, SOLE + 0.062, z - 0.05], w: 0.06, h: 0.06, color: '#f3f0ea', square: 0.4 },
    { at: [x, SOLE + 0.055, z + 0.08], w: 0.058, h: 0.052, color: '#f3f0ea', square: 0.4 },
    { at: [x, SOLE + 0.042, z + 0.18], w: 0.05, h: 0.036, color: PINK, square: 0.4, round: 0.7 },
  ], side), { radial: 16, steps: 4 });
  const cuff = loft(mirrored([
    { at: [x, SOLE + 0.07, z - 0.05], w: 0.062, h: 0.072, color: '#f3f0ea', square: 0.2 },
    { at: [x, SOLE + 0.14, z - 0.01], w: 0.066, h: 0.076, color: TEAL, square: 0.2 },
    { at: [x, SOLE + 0.22, z + 0.06], w: 0.07, h: 0.08, color: '#f3f0ea', square: 0.1, round: 0.1 },
  ], side), { radial: 16, steps: 4 });
  const buckles = [0.02, 0.1].map((on) => painted(box(0.13, 0.014, 0.022, side * x, SOLE + 0.112 - on * 0.2, z + on), '#c9ccd2'));
  return [shell, cuff, ...buckles];
}

// About the middle of the boot: straight, skinny and long, as they were.
function skiBlade() {
  const { length, wide, thick, ahead } = SKI;
  return bent(new BoxGeometry(wide, thick, length, 2, 1, 40).translate(0, -thick / 2, ahead), (p) => {
    const tip = smooth((p.z - ahead - length * 0.41) / (length * 0.09));
    const bend = Math.max(0, p.z - ahead - length * 0.39);
    p.y += 4.2 * bend ** 2;
    p.x *= 1 - 0.72 * tip ** 2;
  });
}

function bindingParts() {
  return [
    painted(box(0.075, 0.03, 0.07, 0, 0.018, 0.2), PURPLE),
    painted(box(0.06, 0.02, 0.05, 0, 0.042, 0.2), YELLOW),
    painted(box(0.075, 0.05, 0.08, 0, 0.026, -0.17), PURPLE),
    painted(box(0.05, 0.02, 0.06, 0, 0.06, -0.18), YELLOW),
  ];
}

// ---------------------------------------------------------------- his head

function neckPart() {
  return loft([
    { at: [0, 0.25, 0.625], w: 0.052, h: 0.052, color: SUNBURN },
    { at: [0, 0.3, 0.68], w: 0.05, h: 0.052, color: SUNBURN },
    { at: [0, 0.35, 0.73], w: 0.052, h: 0.055, color: SUNBURN },
  ], { radial: 16, steps: 3 });
}

// As white above the goggles as it is red below them.
function headParts() {
  const { tall, round, narrow } = HEAD;
  const skull = bent(new SphereGeometry(1, 48, 48), (p) => {
    const jaw = smooth(-1.3 * p.y);
    p.x *= round * narrow * (1 - 0.2 * jaw);
    p.z *= round * (1 - 0.12 * jaw);
    p.y *= tall;
  });
  const burnt = new Color(SUNBURN);
  painted(skull, (colour, p) => {
    const furrow = smooth(Math.cos((p.y - GOGGLES.top - 0.045) * 330) * 2 - 1.2) * smooth(1 - Math.abs(p.x) / 0.06) * smooth((p.y - 0.06) / 0.01) * smooth((0.118 - p.y) / 0.01);
    colour.set(PALE).lerp(burnt, smooth((GOGGLES.bottom + 0.018 - p.y) / 0.02));
    if (p.z > 0) colour.lerp(burnt, 0.5 * furrow);
  });
  const brow = (side) => bent(new SphereGeometry(1, 20, 10).scale(0.03, 0.009, 0.008), (p) => {
    p.y += 0.004 - 9 * p.x ** 2 + 0.002 * Math.sin(p.x * 700);
    p.z -= 5 * p.x ** 2;
  }).rotateZ(-0.16 * side).translate(0.036 * side, 0.066, 0.103);
  const moustache = bent(new SphereGeometry(1, 40, 12).scale(0.054, 0.015, 0.016), (p) => {
    p.y -= 7 * p.x ** 2 - 0.003 * Math.sin(p.x * 900);
    p.z -= 9 * p.x ** 2;
  }).translate(0, -0.071, 0.106);
  return [
    skull,
    painted(new SphereGeometry(1, 20, 16).scale(0.033, 0.042, 0.014).translate(0, -0.113, 0.076), '#32060c'),
    painted(new TorusGeometry(1, 0.17, 8, 28).scale(0.035, 0.045, 0.04).translate(0, -0.113, 0.082), '#b4403a'),
    painted(bent(new BoxGeometry(0.05, 0.013, 0.008, 10, 1, 1), (p) => { p.z -= 6 * p.x ** 2; }).translate(0, -0.083, 0.091), '#fffdf4'),
    painted(new SphereGeometry(1, 14, 10).scale(0.018, 0.009, 0.024).rotateX(0.35).rotateY(0.3).translate(0.008, -0.139, 0.094), '#ec6f7c'),
    painted(new SphereGeometry(1, 16, 12).scale(0.017, 0.03, 0.026).rotateX(-0.25).translate(0, -0.038, 0.118), (colour, p) => colour.set(p.y > -0.052 ? '#fbfbf4' : SUNBURN)),
    painted(moustache, (colour, p) => colour.set(HAIR).multiplyScalar(0.75 + 0.5 * hash(Math.round(p.x * 400), 1, 2))),
    ...[1, -1].flatMap((side) => [
      painted(brow(side), HAIR),
      painted(new SphereGeometry(1, 12, 10).scale(0.012, 0.03, 0.021).rotateY(0.35 * side).translate(0.094 * side, -0.012, -0.008), SUNBURN),
    ]),
  ];
}

// A band `out` from his head between two heights, as far round as `reach` radians either side of his nose.
function band(bottom, top, reach, out, depth = 0.03, segments = 28) {
  const at = (y) => HEAD.round * Math.sqrt(1 - (y / HEAD.tall) ** 2);
  const middle = (bottom + top) / 2;
  const rim = (top - bottom) * 0.1;
  const profile = [
    [at(bottom) - depth, bottom], [at(bottom) + out * 0.8, bottom], [at(middle) + out, bottom + rim],
    [at(middle) + out, top - rim], [at(top) + out * 0.8, top], [at(top) - depth, top],
  ];
  return new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), segments, -reach, 2 * reach).scale(HEAD.narrow + 0.06, 1, 1);
}

function goggleParts() {
  const { bottom, top } = GOGGLES;
  const ends = [1, -1].map((side) => painted(
    box(0.012, 0.044, 0.03, 0, 0, 0).rotateY(0.25 * side).translate(0.099 * side, 0.007, 0.034), INK,
  ));
  return [
    painted(band(bottom, top, 1.12, 0.026), INK),
    painted(band(bottom + 0.005, top - 0.005, 1.05, 0.03, 0.01), TEAL),
    painted(band(-0.01, 0.024, Math.PI, 0.006, 0.01, 40), (colour, p) => colour.set(Math.abs(p.y - 0.007) < 0.006 ? YELLOW : PINK)),
    ...ends,
  ];
}

// Mirrored, orange to blue across it.
function lensPart() {
  return painted(band(GOGGLES.bottom + 0.012, GOGGLES.top - 0.012, 0.97, 0.034, 0.004, 40), (colour, { x, y }) => {
    const across = x * 8 + y * 10;
    colour.copy(LENS[0]).lerp(LENS[1], MathUtils.smoothstep(across, -0.7, 0.1)).lerp(LENS[2], MathUtils.smoothstep(across, 0, 0.8));
  });
}

// Perched on the back of his head, its straps undone and streaming out behind.
function helmetParts() {
  const { radius, at, tippedBack } = HELMET;
  const worn = (geometry, colour) => painted(geometry.scale(0.9, 1, 1.06).rotateX(tippedBack).translate(...at), colour);
  const dome = (size) => new SphereGeometry(size, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.54);
  const strap = (side) => loft([
    { at: [0.1 * side, -0.03, -0.09], w: 0.004, h: 0.009, color: INK },
    { at: [0.125 * side, -0.06, -0.18], w: 0.004, h: 0.009, color: INK },
    { at: [0.11 * side, -0.04, -0.27], w: 0.004, h: 0.009, color: INK },
    { at: [0.13 * side, -0.06, -0.33], w: 0.01, h: 0.012, color: YELLOW },
  ], { radial: 6, steps: 5 });
  return [
    worn(dome(radius), (colour, p) => {
      const stripe = Math.abs(p.x / radius);
      colour.set(stripe < 0.12 ? PINK : stripe < 0.24 ? '#ffffff' : stripe < 0.32 ? PURPLE : YELLOW);
    }),
    worn(dome(radius - 0.012).scale(-1, 1, 1), INK),
    worn(new TorusGeometry(radius * 0.992, 0.008, 8, 40).rotateX(Math.PI / 2).translate(0, -0.015, 0), INK),
    strap(1), strap(-1),
  ];
}

function mulletPart() {
  return loft([
    { at: [0, 0.01, 0.02], w: 0.07, h: 0.04, color: HAIR },
    { at: [0, -0.02, -0.06], w: 0.085, h: 0.034, color: HAIR, strands: 0.006 },
    { at: [0, -0.015, -0.17], w: 0.088, h: 0.026, color: '#7a5026', strands: 0.009 },
    { at: [0, -0.04, -0.28], w: 0.07, h: 0.018, color: '#a5763a', strands: 0.009 },
    { at: [0, -0.02, -0.38], w: 0.03, h: 0.006, color: '#c99a55', strands: 0.005 },
  ], { radial: 28, steps: 4 });
}

// ---------------------------------------------------------------- what it is all made of

function createWardrobe() {
  return {
    nylon: new MeshStandardMaterial({ map: cloth(512, 512, paintJacket), roughness: 0.36 }),
    denim: new MeshStandardMaterial({ map: cloth(256, 512, paintDenim), roughness: 0.85 }),
    skin: new MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
    gloss: new MeshStandardMaterial({ vertexColors: true, roughness: 0.26 }),
    lens: new MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.35 }),
    topSheet: new MeshStandardMaterial({ map: cloth(64, 1024, paintTopSheet), roughness: 0.3 }),
    edge: new MeshStandardMaterial({ color: '#b9bec6', metalness: 0.8, roughness: 0.35 }),
    base: new MeshStandardMaterial({ color: PINK, roughness: 0.4 }),
  };
}

function cloth(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

// Pink, purple and teal in slabs with a lightning bolt of yellow between them, scattered with squiggles, triangles and dots.
// The hem is at the bottom, and the zip three quarters of the way across.
function paintJacket(ctx, width, height) {
  const random = seededRandom(86);
  ctx.fillStyle = PINK;
  ctx.fillRect(0, 0, width, height);
  const slab = (colour, top, teeth, tooth) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let n = 0; n <= teeth * 2; n++) ctx.lineTo((n / (teeth * 2)) * width, top * height + (n % 2 ? tooth : 0) * height);
    ctx.lineTo(width, 0);
    ctx.fill();
  };
  slab(YELLOW, 0.5, 4, 0.16);
  slab(INK, 0.475, 4, 0.16);
  slab(TEAL, 0.46, 4, 0.16);
  slab('#ffffff', 0.2, 4, 0.1);
  slab(PURPLE, 0.18, 4, 0.1);
  ctx.fillStyle = PURPLE;
  ctx.fillRect(0, height * 0.86, width, height * 0.14);
  ctx.fillStyle = YELLOW;
  ctx.fillRect(0, height * 0.845, width, height * 0.015);

  for (let n = 0; n < 34; n++) {
    ctx.save();
    ctx.translate(random() * width, (0.06 + 0.76 * random()) * height);
    ctx.rotate(random() * Math.PI * 2);
    ctx.fillStyle = ctx.strokeStyle = [INK, YELLOW, '#ffffff', PURPLE][n % 4];
    ctx.lineWidth = 5;
    ctx.beginPath();
    if (n % 3 === 0) {
      ctx.moveTo(-22, 0);
      for (let x = -22; x <= 22; x++) ctx.lineTo(x, 7 * Math.sin(x * 0.5));
      ctx.stroke();
    } else if (n % 3 === 1) {
      ctx.moveTo(-11, 9);
      ctx.lineTo(11, 9);
      ctx.lineTo(0, -11);
      ctx.fill();
    } else {
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.fillStyle = INK;
  ctx.fillRect(width * 0.745, 0, width * 0.02, height);
  ctx.fillStyle = '#e8e8ee';
  for (let y = 0; y < height; y += 8) ctx.fillRect(width * 0.7525, y, width * 0.005, 4);
}

// Acid-washed, with a double row of orange stitching up either seam.
function paintDenim(ctx, width, height) {
  const random = seededRandom(87);
  ctx.fillStyle = '#4d77ad';
  ctx.fillRect(0, 0, width, height);
  for (let n = 0; n < 420; n++) {
    const x = random() * width;
    const y = random() * height;
    const r = 5 + random() * 24;
    const wash = ctx.createRadialGradient(x, y, 0, x, y, r);
    const tone = random() < 0.68 ? '214,230,246' : '38,66,112';
    wash.addColorStop(0, `rgba(${tone},0.34)`);
    wash.addColorStop(1, `rgba(${tone},0)`);
    ctx.fillStyle = wash;
    for (const dx of [-width, 0, width]) ctx.fillRect(x + dx - r, y - r, 2 * r, 2 * r);
  }
  ctx.fillStyle = 'rgba(20,36,70,0.16)';
  for (let y = -width; y < height; y += 4) {
    for (let x = 0; x < width; x += 4) ctx.fillRect(x, y + x, 2, 2);
  }
  for (const seam of [0, 0.5, 1]) {
    ctx.fillStyle = 'rgba(22,38,74,0.6)';
    ctx.fillRect(seam * width - 2, 0, 4, height);
    ctx.fillStyle = '#e58a2c';
    for (const off of [-7, 6]) for (let y = 0; y < height; y += 9) ctx.fillRect(seam * width + off, y, 2, 6);
  }
}

function paintTopSheet(ctx, width, height) {
  ctx.fillStyle = YELLOW;
  ctx.fillRect(0, 0, width, height);
  const bands = [[PINK, 0, 0.3], [TEAL, 0.62, 0.2], [PURPLE, 0.8, 0.2]];
  for (const [colour, from, tall] of bands) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(0, from * height);
    ctx.lineTo(width, (from + 0.04) * height);
    ctx.lineTo(width, (from + tall + 0.04) * height);
    ctx.lineTo(0, (from + tall) * height);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(width / 2, height * 0.2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 58px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('JERRY', 0, 2);
  ctx.restore();
}
