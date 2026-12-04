// The horse's long hair: mane, forelock, tail, the feather on its fetlocks, whiskers and lashes. All of it is thin ribbons,
// each a lock that the material frays into strands (see materials.js).

import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, MathUtils, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seededRandom } from '../../scene/random.js';
import { WHITE } from '../../scene/coats.js';
import { crestOfNeck } from './body.js';
import { ARM, TAIL, TAIL_SEGMENT, TAIL_SEGMENTS, tie } from './skeleton.js';

const { lerp } = MathUtils;

// `locks` are { points, width, out, from, to, stream }: where it runs, how wide, which way it faces, its colours from root
// to tip, and how freely the wind takes it.
function ribbons(locks, steps = 6) {
  const positions = [];
  const normals = [];
  const colours = [];
  const strands = [];
  const index = [];
  const spot = new Vector3();
  const along = new Vector3();
  const across = new Vector3();
  const facing = new Vector3();
  const colour = new Color();
  locks.forEach(({ points, width, out, from, to = from, stream = 0 }, n) => {
    const line = new CatmullRomCurve3(points.map((point) => new Vector3(...point)));
    const first = positions.length / 3;
    for (let step = 0; step <= steps; step++) {
      const k = step / steps;
      line.getPoint(k, spot);
      across.crossVectors(line.getTangent(k, along), out).normalize();
      facing.crossVectors(across, along).normalize();
      colour.copy(from).lerp(to, k * k);
      const half = width * 0.5 * Math.min(1, 0.4 + 3 * k) * (1 - 0.8 * k ** 3);
      for (const side of [-1, 1]) {
        positions.push(spot.x + across.x * side * half, spot.y + across.y * side * half, spot.z + across.z * side * half);
        normals.push(facing.x + across.x * side * 0.5, facing.y + across.y * side * 0.5, facing.z + across.z * side * 0.5);
        colours.push(colour.r, colour.g, colour.b);
        strands.push(n * 3.7 + (side + 1) / 2, k, k * stream);
      }
      if (step === 0) continue;
      const b = first + step * 2;
      index.push(b - 2, b - 1, b, b, b - 1, b + 1);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  geometry.setAttribute('strand', new Float32BufferAttribute(strands, 3));
  geometry.setIndex(index);
  return geometry;
}

// One horse's hair is never all one colour: each lock is a little lighter or darker, and bleached toward its tip.
function shades(look, random) {
  const root = new Color(look.mane);
  const tip = root.clone().lerp(new Color(look.pale), 0.35);
  return () => {
    const light = 0.75 + 0.5 * random();
    return { from: root.clone().multiplyScalar(light), to: tip.clone().multiplyScalar(light) };
  };
}

// Out of the crest and down the off side, a few locks over the other.
export function maneGeometry(look) {
  const random = seededRandom(7);
  const shade = shades(look, random);
  const { line, widths } = crestOfNeck();
  const locks = Array.from({ length: 330 }, (_, i) => {
    const k = 0.1 + 0.9 * ((i + random()) / 330);
    const { x: w } = widths.getPoint(k);
    const { y, z } = line.getPoint(k);
    const side = random() < 0.8 ? -1 : 1;
    const long = (side < 0 ? 0.42 : 0.26) * (0.6 + 0.6 * random()) * (0.75 + 0.5 * Math.sin(k * Math.PI));
    const under = i % 5 === 0;
    const off = under ? 0.004 : 0.008 + 0.022 * random();
    const stray = under ? 0 : 0.07 * (random() - 0.5);
    return {
      points: [
        [side * 0.012 * random(), y - 0.02, z + 0.014],
        [side * (0.02 + 0.03 * random()), y + 0.002 + 0.014 * random(), z - 0.004 - 0.01 * random()],
        [side * (w * 0.8 + off), y - long * 0.3, z + 0.02 + stray * 0.5],
        [side * (w + off), y - long * 0.65, z + 0.03 + stray],
        [side * (w + off * 1.4), y - long, z + 0.02 + stray * 1.6],
      ],
      width: under ? 0.056 : 0.014 + 0.018 * random(), out: new Vector3(side, 0.35, -0.3), stream: under ? 0.4 : 0.55 + 0.45 * random(), ...shade(),
    };
  });
  return tie(ribbons(locks, 7), ['chest', 2.36, 'neck', 2.69, 'crest', 3.0, 'head'], { up: true, soft: 0.13 });
}

export function tailGeometry(look) {
  const random = seededRandom(19);
  const shade = shades(look, random);
  const length = TAIL_SEGMENT * (TAIL_SEGMENTS + 0.3);
  const [, top, back] = TAIL;
  const locks = Array.from({ length: 220 }, () => {
    const angle = random() * Math.PI * 2;
    const from = 0.3 * random() ** 2;
    const long = lerp(from, 1, 0.62 + 0.38 * random());
    const at = (k, spread) => [Math.cos(angle) * spread, top - length * k, back + Math.sin(angle) * spread * 0.8];
    return {
      points: [at(from - 0.06, 0.018), at(lerp(from, long, 0.2), 0.045 + 0.022 * random()), at(lerp(from, long, 0.6), 0.056 + 0.05 * random()), at(long, 0.018 + 0.07 * random())],
      width: 0.015 + 0.018 * random(), out: new Vector3(Math.cos(angle), 0, Math.sin(angle)), stream: 0.4, ...shade(),
    };
  });
  const chain = ['tail0'];
  for (let i = 1; i < TAIL_SEGMENTS; i++) chain.push(top - i * TAIL_SEGMENT, `tail${i}`);
  return tie(ribbons(locks, 8), chain, { soft: 0.1 });
}

// The tufts behind the fetlocks, white over a white sock.
export function featherGeometry(look) {
  const random = seededRandom(3);
  return mergeGeometries([1, -1].map((side) => {
    const color = new Color(look.socks[side > 0 ? 0 : 1] ? WHITE : look.mane);
    const locks = Array.from({ length: 22 }, () => {
      const angle = (random() - 0.5) * 2.4;
      const [x, z] = [Math.sin(angle), -Math.cos(angle)];
      const long = 0.08 + 0.045 * random();
      const at = (out, y) => [ARM.wrist[0] * side + x * out, y, ARM.wrist[2] - 0.004 + z * out];
      return { points: [at(0.052, 1.125), at(0.076, 1.1), at(0.086, 1.1 - long * 0.6), at(0.078, 1.1 - long)], width: 0.018, out: new Vector3(x, 0, z), from: color };
    });
    return tie(ribbons(locks, 4), [side > 0 ? 'leftHoof' : 'rightHoof']);
  }));
}

// What grows on the head, in its own space (see head.js): the forelock tumbling over the goggles, and the whiskers.
export function headHairGeometry(look) {
  const random = seededRandom(23);
  const shade = shades(look, random);
  const locks = Array.from({ length: 64 }, () => {
    const x = (random() - 0.5) * 0.075;
    const sweep = x * 0.9 - 0.045 * random();
    const long = 0.08 + 0.11 * random();
    const lift = 0.012 * random();
    return {
      points: [[x * 0.6, 0.09, 0.05], [x, 0.112 + lift, 0.1], [x + sweep * 0.5, 0.106 + lift, 0.1 + long * 0.5], [x + sweep, 0.07 + lift, 0.1 + long]],
      width: 0.008 + 0.008 * random(), out: new Vector3(0, 1, 0.2), ...shade(),
    };
  });
  const dark = new Color(look.muzzle).multiplyScalar(0.5);
  for (let i = 0; i < 30; i++) {
    const side = i % 2 ? 1 : -1;
    const [y, z] = [-0.02 - 0.09 * random(), 0.54 + 0.1 * random()];
    const [from, to] = [0.055 + 0.02 * random(), 0.025 + 0.045 * random()];
    locks.push({
      points: [[side * from, y, z], [side * (from + to * 0.6), y - to * 0.15, z + to * 0.3], [side * (from + to), y - to * 0.5, z + to * 0.5]],
      width: 0.0013, out: new Vector3(0, 1, 0), from: dark,
    });
  }
  return ribbons(locks, 5);
}

// The lashes of an upper lid, along the edge of it: `radius` is the lid's, and `edge` how far up from straight ahead that is.
export function lashGeometry(radius, edge) {
  const random = seededRandom(5);
  const black = new Color('#0c0908');
  const locks = Array.from({ length: 30 }, (_, i) => {
    const angle = 0.45 + ((Math.PI - 0.9) * i) / 29;
    const [x, up, out] = [Math.cos(angle), Math.sin(angle) * Math.sin(edge), Math.sin(angle) * Math.cos(edge)];
    const long = 0.013 + 0.008 * random();
    const at = (off, lift) => [x * (radius + off), up * (radius + off) + lift, out * (radius + off)];
    return { points: [at(0, 0), at(long * 0.7, -0.003), at(long, 0.002)], width: 0.0028, out: new Vector3(0, 1, 0), from: black };
  });
  return ribbons(locks, 3);
}
