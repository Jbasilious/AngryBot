// The horse's long bony head: a skull with a jaw that drops open on teeth and a tongue, and the ears. Its eyes are in
// eyes.js and its hair in hair.js. Its proportions are a real horse's, off a photograph.
//
// It is modelled looking straight ahead along +Z from the poll, where it hangs on the neck: `z` runs down the face, `y` out
// of the forehead.

import { Color, Float32BufferAttribute, MathUtils, Uint16BufferAttribute } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { smooth } from '../../scene/sculpt.js';
import { loft } from '../../scene/shape.js';
import { cage } from './cage.js';
import { GUM, facePaint, flared, swollen, veined } from './flesh.js';

const TEETH = '#d9cfa8';

// Where the jaw is hinged, and where the ears stand, on the head.
export const JAW = [0, -0.1, 0.07];
export const EAR = [0.08, 0.072, -0.012];

// The whole head but for its chin: the flat of the forehead and the nose, the eyes' bones standing out of the sides, the
// great flat cheeks, and the jaw drawn up from them to the corners of the mouth. From there on it is only the upper lip.
const HEAD = {
  from: [0, -0.04, -0.09],
  rows: [
    { z: -0.075, at: [[0, 0.03], [0.035, 0.024], [0.058, 0], [0.066, -0.035], [0.062, -0.07], [0.05, -0.1], [0.03, -0.115], [0, -0.12]] },
    { z: -0.03, at: [[0, 0.066], [0.04, 0.06], [0.072, 0.034], [0.086, -0.01], [0.083, -0.065], [0.074, -0.12], [0.05, -0.158], [0, -0.15]] },
    { z: 0.03, at: [[0, 0.08], [0.045, 0.074], [0.08, 0.046], [0.096, 0], [0.095, -0.07], [0.09, -0.145], [0.064, -0.208], [0, -0.17]] },
    { z: 0.09, at: [[0, 0.083], [0.052, 0.078], [0.09, 0.052], [0.105, 0.008], [0.1, -0.065], [0.097, -0.15], [0.067, -0.244], [0, -0.185]] },
    { z: 0.15, at: [[0, 0.081], [0.054, 0.077], [0.096, 0.054], [0.111, 0.01], [0.102, -0.062], [0.093, -0.15], [0.062, -0.25], [0, -0.19]] },
    { z: 0.21, at: [[0, 0.076], [0.051, 0.072], [0.088, 0.049], [0.102, 0.004], [0.098, -0.055], [0.083, -0.14], [0.054, -0.23], [0, -0.183]] },
    { z: 0.28, at: [[0, 0.071], [0.044, 0.067], [0.071, 0.043], [0.083, 0], [0.086, -0.048], [0.07, -0.116], [0.045, -0.188], [0, -0.164]] },
    { z: 0.36, at: [[0, 0.065], [0.037, 0.061], [0.058, 0.038], [0.068, 0], [0.072, -0.04], [0.059, -0.095], [0.038, -0.154], [0, -0.143]] },
    { z: 0.44, at: [[0, 0.06], [0.033, 0.056], [0.052, 0.034], [0.062, 0], [0.065, -0.035], [0.056, -0.08], [0.036, -0.132], [0, -0.126]] },
    { z: 0.51, at: [[0, 0.058], [0.034, 0.055], [0.057, 0.036], [0.068, 0.002], [0.068, -0.032], [0.059, -0.074], [0.036, -0.12], [0, -0.118]] },
    { z: 0.54, at: [[0, 0.058], [0.036, 0.055], [0.062, 0.037], [0.073, 0.004], [0.072, -0.032], [0.061, -0.075], [0.036, -0.08], [0, -0.078]] },
    { z: 0.57, at: [[0, 0.057], [0.038, 0.054], [0.066, 0.037], [0.078, 0.006], [0.074, -0.032], [0.062, -0.074], [0.034, -0.08], [0, -0.078]] },
    { z: 0.61, at: [[0, 0.05], [0.037, 0.047], [0.063, 0.031], [0.073, 0.002], [0.07, -0.036], [0.057, -0.076], [0.032, -0.082], [0, -0.08]] },
    { z: 0.645, at: [[0, 0.032], [0.032, 0.028], [0.052, 0.013], [0.06, -0.012], [0.058, -0.042], [0.047, -0.072], [0.027, -0.081], [0, -0.08]] },
    { z: 0.668, at: [[0, 0.005], [0.022, 0.002], [0.036, -0.01], [0.042, -0.028], [0.041, -0.048], [0.034, -0.07], [0.02, -0.079], [0, -0.08]] },
  ],
  to: [0, -0.045, 0.679],
};
// The lower lip and the chin, coming out from under the skin of the cheeks at the corners of the mouth.
const CHIN = {
  from: [0, -0.13, 0.28],
  rows: [
    { z: 0.3, at: [[0, -0.1], [0.025, -0.1], [0.042, -0.106], [0.048, -0.12], [0.045, -0.136], [0.038, -0.148], [0.025, -0.155], [0, -0.148]] },
    { z: 0.4, at: [[0, -0.085], [0.03, -0.085], [0.046, -0.089], [0.05, -0.1], [0.047, -0.112], [0.04, -0.123], [0.028, -0.132], [0, -0.126]] },
    { z: 0.48, at: [[0, -0.082], [0.03, -0.081], [0.049, -0.083], [0.055, -0.091], [0.051, -0.101], [0.043, -0.109], [0.028, -0.117], [0, -0.114]] },
    { z: 0.525, at: [[0, -0.08], [0.032, -0.079], [0.054, -0.079], [0.061, -0.086], [0.058, -0.103], [0.049, -0.118], [0.031, -0.128], [0, -0.128]] },
    { z: 0.565, at: [[0, -0.081], [0.032, -0.08], [0.053, -0.08], [0.06, -0.09], [0.058, -0.111], [0.05, -0.133], [0.031, -0.149], [0, -0.153]] },
    { z: 0.6, at: [[0, -0.083], [0.03, -0.083], [0.048, -0.084], [0.054, -0.093], [0.052, -0.112], [0.044, -0.13], [0.027, -0.142], [0, -0.145]] },
    { z: 0.635, at: [[0, -0.084], [0.024, -0.084], [0.038, -0.085], [0.043, -0.092], [0.041, -0.106], [0.034, -0.119], [0.02, -0.127], [0, -0.129]] },
  ],
  to: [0, -0.1, 0.656],
};

const HEAD_LUMPS = [
  [[0.104, 0.046, 0.165], [0.022, 0.013, 0.045], 0.014],    // the bone over the eye, the hollow behind that, and the arch
  [[0.084, 0.058, 0.085], [0.024, 0.022, 0.028], -0.011],   // of it running back to the ear
  [[0.104, 0.008, 0.09], [0.02, 0.013, 0.045], 0.008],
  [[0.112, -0.036, 0.19], [0.02, 0.009, 0.035], 0.005],     // the bag under it
  [[0.1, -0.056, 0.235], [0.022, 0.014, 0.04], 0.01],       // the crest of the cheekbone, running down from that
  [[0.085, -0.052, 0.3], [0.022, 0.013, 0.045], 0.01],
  [[0.078, -0.088, 0.3], [0.022, 0.02, 0.05], -0.009],
  [[0.072, -0.01, 0.33], [0.02, 0.018, 0.06], -0.005],
  [[0.1, -0.14, 0.11], [0.04, 0.06, 0.055], 0.013],         // the round of the cheek, and the edge of it
  [[0.095, -0.1, 0.205], [0.03, 0.035, 0.014], -0.006],
  [[0.08, -0.165, 0.232], [0.03, 0.045, 0.014], -0.009],
  [[0.095, -0.12, 0.02], [0.03, 0.08, 0.016], -0.007],
  [[0.04, 0.052, 0.37], [0.012, 0.014, 0.1], 0.004],        // the long flat bone of the nose
  [[0.063, 0.02, 0.45], [0.016, 0.018, 0.05], -0.007],      // the soft hollow behind the nostril
  [[0.068, -0.045, 0.555], [0.02, 0.014, 0.05], 0.004],     // the split upper lip
  [[0.024, 0.01, 0.66], [0.018, 0.024, 0.02], 0.005],
  [[0, -0.03, 0.675], [0.008, 0.035, 0.03], -0.003],
  [[0.064, -0.078, 0.512], [0.02, 0.018, 0.012], -0.006],   // the corner of the mouth
];

export function skullGeometry(look) {
  const skin = cage(HEAD, look.coat, { across: 8, along: 10, paint: facePaint(look) });
  const skull = veined(swollen(flared(skin), HEAD_LUMPS), look.coat, [1, -1].flatMap((side) => [
    [[0.08 * side, -0.1, 0.25], [0.08 * side, -0.07, 0.32], [0.066 * side, -0.03, 0.37], [0.062 * side, 0, 0.42]],
    [[0.074 * side, -0.055, 0.34], [0.07 * side, -0.058, 0.4], [0.066 * side, -0.05, 0.46]],
  ]), 0.0026);
  return hinged(mergeGeometries([skull, ...teeth(0.638, -0.077, 0.03)]));
}

// Ties the head to its skull (bone 0) and its jaw (bone 1): the skin of the cheeks is stretched between the two.
function hinged(geometry) {
  const { position } = geometry.attributes;
  const indices = new Uint16Array(position.count * 4);
  const weights = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) {
    const [y, z] = [position.getY(i), position.getZ(i)];
    const lips = -0.045 - 0.035 * smooth(z / 0.5);
    const chin = -0.297 + 0.347 * MathUtils.clamp(z, 0.12, 0.52);
    const much = smooth((lips - y) / (0.65 * (lips - chin))) * smooth((z + 0.02) / 0.14) * smooth((0.56 - z) / 0.03);
    indices[i * 4 + 1] = 1;
    weights.set([1 - much, much], i * 4);
  }
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4));
  return geometry;
}

// Six long flat incisors in a row round the front of the mouth, worn and yellow.
function teeth(z, y, length) {
  return [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((i) => {
    const back = 0.0045 * i * i;
    const worn = 1 - 0.12 * Math.abs(Math.sin(i * 7));
    const color = new Color(TEETH).multiplyScalar(0.85 + 0.15 * Math.abs(Math.cos(i * 5)));
    return loft([
      { at: [i * 0.0135, y + Math.sign(length) * 0.012, z - back - 0.006], w: 0.0062, h: 0.007, color: GUM, square: 0.8 },
      { at: [i * 0.0135, y - length * 0.2, z - back], w: 0.0066, h: 0.007, color, square: 0.8 },
      { at: [i * 0.0137, y - length * worn, z - back + 0.005], w: 0.0064, h: 0.005, color, square: 0.8, round: 0.4 },
    ], { radial: 8, steps: 1 });
  });
}

// Modelled like the skull, then moved so that its hinge is its origin.
export function jawGeometry(look) {
  const chin = cage(CHIN, look.coat, { across: 5, along: 6, paint: facePaint(look) });
  return mergeGeometries([chin, ...teeth(0.624, -0.076, -0.026)]).translate(-JAW[0], -JAW[1], -JAW[2]);
}

// Lolls out over the teeth once the jaw is open. Its origin is its root, well back in the mouth.
export function tongueGeometry() {
  const color = '#b9525f';
  return loft([
    { at: [0, 0, 0], w: 0.028, h: 0.012, color },
    { at: [0, 0.004, 0.12], w: 0.034, h: 0.013, color, cup: 0.2 },
    { at: [0, 0.006, 0.24], w: 0.036, h: 0.012, color, cup: 0.25 },
    { at: [0, 0.0, 0.33], w: 0.038, h: 0.01, color, cup: 0.25 },
    { at: [0, -0.012, 0.4], w: 0.024, h: 0.008, color },
  ], { radial: 20, steps: 5, paint: (colour, { point }) => colour.multiplyScalar(0.9 + 0.2 * Math.abs(Math.sin(point.x * 160) * Math.sin(point.z * 150))) });
}

export function earGeometry(look, side) {
  const dark = new Color(look.ears);
  const points = new Color(look.points);
  const color = look.coat;
  return loft([
    { at: [-0.006 * side, -0.025, 0], w: 0.034, h: 0.034, color },
    { at: [0, 0.01, 0], w: 0.031, h: 0.033, color, cup: -0.2, level: 1 },
    { at: [0.008 * side, 0.05, 0], w: 0.042, h: 0.042, color, cup: -0.5, level: 2 },
    { at: [0.013 * side, 0.092, 0.002], w: 0.039, h: 0.038, color, cup: -0.5, level: 3 },
    { at: [0.011 * side, 0.132, 0.008], w: 0.023, h: 0.022, color, cup: -0.4, level: 4 },
    { at: [0.003 * side, 0.163, 0.015], w: 0.004, h: 0.004, color, level: 5 },
  ], {
    radial: 24, steps: 6,
    paint: (colour, { sin, level }) => {
      if (sin < -0.2 && level > 0.6 && level < 4.5) colour.copy(dark);
      colour.lerp(points, smooth(level - 3.8));
    },
  }).rotateY(0.5 * side);
}
