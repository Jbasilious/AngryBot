// Muscle, bone and veins for the horse's skin, and the colours of its coat. A coat is one of blackjack's (see
// scene/coats.js), so that they are the same horses. Its dapples and patches are in materials.js.

import { CatmullRomCurve3, Color, Float32BufferAttribute, TubeGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WHITE } from '../../scene/coats.js';
import { hash, painted, smooth } from '../../scene/sculpt.js';

export const GUM = '#7d4143';
const HORN = '#2b231d';
const PALE_HORN = '#b3a083';

// Swells a skin out by the lumps under it, or in by the hollows: each is [middle, reach along each axis, how far], and
// one off the middle is on both sides. Hollows are darker, as if out of the light.
export function swollen(geometry, lumps) {
  const { position, normal, color } = geometry.attributes;
  const both = lumps.flatMap(([[x, y, z], size, by]) => (x ? [x, -x] : [x]).map((side) => [side, y, z, ...size, by]));
  for (let i = 0; i < position.count; i++) {
    const [px, py, pz] = [position.getX(i), position.getY(i), position.getZ(i)];
    let out = 0;
    for (const [x, y, z, rx, ry, rz, by] of both) {
      const far = ((px - x) / rx) ** 2 + ((py - y) / ry) ** 2 + ((pz - z) / rz) ** 2;
      if (far < 7) out += by * Math.exp(-far);
    }
    position.setXYZ(i, px + normal.getX(i) * out, py + normal.getY(i) * out, pz + normal.getZ(i) * out);
    const lit = Math.max(0.35, 1 + 14 * Math.min(0.008, out));
    color.setXYZ(i, color.getX(i) * lit, color.getY(i) * lit, color.getZ(i) * lit);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Veins standing up under a skin along each of `paths`, which need only pass near it.
export function veined(geometry, color, paths, radius = 0.0035) {
  const { position, normal } = geometry.attributes;
  const spot = new Vector3();
  const facing = new Vector3();
  const skin = Array.from({ length: position.count }, (_, i) => [
    new Vector3().fromBufferAttribute(position, i), new Vector3().fromBufferAttribute(normal, i),
  ]);

  // Moves `point` onto the skin near it, and returns the way out from there.
  function settle(point) {
    let least = Infinity;
    for (const [at] of skin) least = Math.min(least, at.distanceToSquared(point));
    const reach = 2 * 0.013 ** 2;
    const out = new Vector3();
    let off = 0;
    let total = 0;
    for (const [at, way] of skin) {
      const weight = Math.exp((least - at.distanceToSquared(point)) / reach);
      if (weight < 0.01) continue;
      out.addScaledVector(way, weight);
      off += weight * spot.subVectors(at, point).dot(way);
      total += weight;
    }
    point.addScaledVector(out.normalize(), off / total);
    return out;
  }

  const veins = paths.map((path) => {
    const points = new CatmullRomCurve3(path.map((point) => new Vector3(...point))).getPoints(path.length * 6);
    points.forEach(settle);
    const ways = points.map(settle);
    const steps = points.length * 2;
    const line = new CatmullRomCurve3(points);
    const vein = new TubeGeometry(line, steps, radius, 6);
    // Flat, thinning out to nothing at either end, and lit more like the skin it is under than like a pipe.
    for (let i = 0; i < vein.attributes.position.count; i++) {
      const k = Math.floor(i / 7) / steps;
      const way = ways[Math.round(line.getUtoTmapping(k) * (ways.length - 1))];
      const middle = line.getPointAt(k);
      facing.fromBufferAttribute(vein.attributes.normal, i);
      const thick = radius * Math.min(1, 5 * k, 5 * (1 - k)) * (1 + 0.25 * Math.sin(k * 23));
      spot.copy(facing).addScaledVector(way, -0.4 * facing.dot(way)).multiplyScalar(thick).add(middle).addScaledVector(way, -0.1 * radius);
      vein.attributes.position.setXYZ(i, spot.x, spot.y, spot.z);
      facing.addScaledVector(way, 1.2).normalize();
      vein.attributes.normal.setXYZ(i, facing.x, facing.y, facing.z);
    }
    return painted(vein, color);
  });
  return mergeGeometries([geometry, ...veins]);
}

// Marks where a coat's dapples or patches may show: `much(x, y, z)`, 0 to 1.
export function patterned(geometry, much) {
  const { position } = geometry.attributes;
  const marks = Array.from({ length: position.count }, (_, i) => much(position.getX(i), position.getY(i), position.getZ(i)));
  geometry.setAttribute('pattern', new Float32BufferAttribute(marks, 1));
  return geometry;
}

// The trunk and neck: pale down the belly and throat, darker along the spine, and the roots of the mane.
export function bodyPaint(look) {
  const pale = new Color(look.pale);
  const mane = new Color(look.mane);
  return (colour, { point, normal, sin }) => {
    colour.lerp(pale, 0.6 * smooth(normal.z * 1.5 - 0.35));
    colour.multiplyScalar(1 - 0.3 * smooth(sin * 2 - 0.9));
    colour.lerp(mane, smooth((sin - 0.95) * 30) * smooth((point.y - 2.42) / 0.18));
  };
}

// Down a foreleg by height: the coat to the knee, the points below it (black on a bay), white as far up as the sock
// comes, and the hoof.
export function legPaint(look, sock, { knee, sockTop, stockingTop, coronet }) {
  const points = new Color(look.points);
  const white = new Color(WHITE);
  const hoof = new Color(sock ? PALE_HORN : HORN);
  const whiteTo = [-Infinity, sockTop, stockingTop][sock];
  return (colour, { point }) => {
    const ragged = 0.012 * hash(Math.round(point.x * 90), 3, Math.round(point.z * 90));
    colour.lerp(points, smooth((knee + 0.1 - point.y) / 0.14));
    colour.lerp(white, smooth((whiteTo + ragged - point.y) / 0.008));
    if (point.y < coronet) colour.copy(hoof).multiplyScalar(0.8 + 0.25 * hash(Math.round(point.y * 220), 1, 1));
  };
}

// White down the face: [from, to, half as wide], in metres along it.
const MARKINGS = {
  star: [0.02, 0.17, 0.026],
  stripe: [0.15, 0.57, 0.014],
  blaze: [-0.02, 0.68, 0.036],
  snip: [0.52, 0.64, 0.02],
};

// The nostrils: big soft commas, leaning back toward the top of the nose. `far` is how far out from the middle of one a
// point is, 1 at its edge.
const NOSTRIL = { at: new Vector3(0.074, 0.006, 0.575), out: new Vector3(0.84, 0.3, 0.45).normalize(), long: 0.035, wide: 0.02, deep: 0.036 };
NOSTRIL.down = new Vector3(0, -0.62, 0.78).addScaledVector(NOSTRIL.out, -new Vector3(0, -0.62, 0.78).dot(NOSTRIL.out)).normalize();
NOSTRIL.over = new Vector3().crossVectors(NOSTRIL.out, NOSTRIL.down);
const fromNostril = new Vector3();

function far(x, y, z) {
  fromNostril.set(Math.abs(x), y, z).sub(NOSTRIL.at);
  const down = fromNostril.dot(NOSTRIL.down);
  const over = fromNostril.dot(NOSTRIL.over) + 7 * down * down;
  return Math.hypot(down / NOSTRIL.long, over / (NOSTRIL.wide * (1 + 0.3 * down / NOSTRIL.long)), Math.max(0, Math.abs(fromNostril.dot(NOSTRIL.out)) - 0.03) / 0.02);
}

// Opens the nostrils in the skin of a face, each with a thick rim standing up round it.
export function flared(geometry) {
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const from = far(x, y, z);
    if (from > 3) continue;
    const by = 0.007 * Math.exp(-(((from - 1.2) / 0.35) ** 2)) - NOSTRIL.deep * smooth((1.02 - from) / 0.5);
    position.setXYZ(i, x + Math.sign(x) * NOSTRIL.out.x * by, y + NOSTRIL.out.y * by, z + NOSTRIL.out.z * by);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function facePaint(look) {
  const muzzle = new Color(look.muzzle);
  const pale = new Color(look.pale);
  const white = new Color(WHITE);
  const pit = new Color('#0a0606');
  const gum = new Color(GUM);
  const markings = look.face.map((name) => MARKINGS[name]);
  return (colour, { point: { x, y, z }, normal }) => {
    colour.lerp(pale, 0.3 * smooth(-normal.y * 1.4 - 0.2));
    colour.lerp(muzzle, smooth((z - 0.47) / 0.1));
    const fromEye = ((Math.abs(x) - 0.11) / 0.03) ** 2 + ((y - 0.006) / 0.04) ** 2 + ((z - 0.168) / 0.055) ** 2;
    colour.lerp(muzzle, 0.75 * Math.exp(-fromEye));
    if (z > 0.5 && y < -0.07 && y > -0.09) colour.lerp(gum, smooth(Math.abs(normal.y) * 8 - 6.5) * smooth((0.045 - Math.abs(x)) / 0.01) * smooth((0.64 - z) / 0.015));
    colour.lerp(pit, smooth((1.02 - far(x, y, z)) / 0.3));
    if (normal.y < 0.15 || y < -0.02) return;
    for (const [from, to, half] of markings) {
      const wide = half * (1 + 0.3 * Math.sin(z * 43) + 0.15 * Math.sin(z * 97)) * smooth((z - from) / 0.04) * smooth((to - z) / 0.04);
      colour.lerp(white, smooth((wide - Math.abs(x)) / 0.006));
    }
  };
}
