// The horse's bare body, stood up on its hind legs: the deep barrel running up into the neck as one skin, and the
// forelegs that hang from it as arms. Modelled on the standing horse (see skeleton.js) and tied to its bones.

import { CatmullRomCurve3, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { smooth } from '../../scene/sculpt.js';
import { loft } from '../../scene/shape.js';
import { bodyPaint, legPaint, patterned, swollen, veined } from './flesh.js';
import { ARM, tie } from './skeleton.js';

const TRUNK = [
  { at: [0, 1.1, 0], w: 0.16, h: 0.16 },
  { at: [0, 1.18, 0], w: 0.25, h: 0.25 },
  { at: [0, 1.28, -0.005], w: 0.3, h: 0.315, square: 0.1 },                  // the haunches
  { at: [0, 1.45, 0.008], w: 0.305, h: 0.345, square: 0.1, ridge: -0.014 },  // the loins
  { at: [0, 1.62, 0.034], w: 0.322, h: 0.382, ridge: -0.016 },               // tucked up at the flank
  { at: [0, 1.8, 0.06], w: 0.366, h: 0.43, ridge: -0.016 },                  // the barrel
  { at: [0, 1.98, 0.062], w: 0.372, h: 0.44, square: 0.12, ridge: -0.012, keel: -0.004 },
  { at: [0, 2.14, 0.054], w: 0.348, h: 0.426, square: 0.3, ridge: 0.008, keel: -0.014 },  // the girth
  { at: [0, 2.28, 0.05], w: 0.31, h: 0.388, square: 0.34, ridge: 0.028, keel: -0.012 },   // the shoulders
  { at: [0, 2.41, 0.076], w: 0.24, h: 0.344, square: 0.15, ridge: 0.036 },                // the withers
  { at: [0, 2.55, 0.13], w: 0.188, h: 0.292, ridge: 0.034 },
  { at: [0, 2.69, 0.2], w: 0.147, h: 0.232, ridge: 0.03 },                   // the arch of the neck
  { at: [0, 2.83, 0.29], w: 0.126, h: 0.192, ridge: 0.022 },
  { at: [0, 2.95, 0.376], w: 0.109, h: 0.156, ridge: 0.01 },                 // the throat
  { at: [0, 3.05, 0.45], w: 0.09, h: 0.118, round: 0.8 },
];
const WITHERS = 9; // the section of TRUNK where the neck starts

export const UP_THE_BACK = ['pelvis', 1.5, 'spine', 1.8, 'chest', 2.36, 'neck', 2.69, 'crest', 3.0, 'head'];
export const BACK_SOFT = 0.13;

const ribs = [0, 1, 2, 3, 4, 5, 6].flatMap((i) => [
  [[0.33, 1.7 + 0.062 * i, 0.22 - 0.014 * i], [0.13, 0.015, 0.18], 0.006],
  [[0.31, 1.73 + 0.062 * i, -0.15], [0.13, 0.015, 0.14], 0.005],
]);

const TRUNK_LUMPS = [
  [[0.12, 2.22, 0.4], [0.09, 0.1, 0.11], 0.044],     // the breast, its point, and the fold under it
  [[0, 2.31, 0.41], [0.05, 0.05, 0.08], 0.026],
  [[0, 2.2, 0.45], [0.02, 0.14, 0.09], -0.026],
  [[0.11, 2.07, 0.45], [0.13, 0.055, 0.1], -0.013],
  [[0, 1.74, 0.46], [0.24, 0.17, 0.12], 0.024],         // a grass belly, its line down the middle
  [[0, 1.8, 0.49], [0.013, 0.24, 0.07], -0.007],
  ...ribs,
  [[0.31, 1.6, 0.0], [0.08, 0.06, 0.13], -0.018],      // the hollow of the flank
  [[0.34, 2.0, 0.02], [0.06, 0.16, 0.08], 0.012],
  [[0.18, 2.25, -0.2], [0.07, 0.17, 0.1], 0.036],       // shoulder blades, the muscles either side of their spines
  [[0.2, 2.27, -0.17], [0.014, 0.15, 0.06], -0.012],
  [[0.17, 2.05, -0.28], [0.1, 0.034, 0.1], -0.02],
  [[0.09, 1.8, -0.35], [0.05, 0.32, 0.09], 0.03],     // the long muscles either side of the spine
  [[0.178, 1.8, -0.31], [0.03, 0.28, 0.08], -0.016],
  [[0, 1.8, -0.37], [0.02, 0.38, 0.08], -0.026],
  [[0, 2.36, -0.26], [0.05, 0.1, 0.08], 0.03],
  [[0.2, 2.42, 0.2], [0.05, 0.06, 0.09], -0.025],       // the hollow in front of the shoulder
  [[0.16, 2.56, 0.13], [0.06, 0.18, 0.075], 0.02],      // the long muscles of the neck
  [[0.12, 2.8, 0.25], [0.05, 0.13, 0.06], 0.014],
  [[0.1, 2.62, 0.02], [0.05, 0.2, 0.06], 0.012],
  [[0.085, 2.6, 0.375], [0.026, 0.16, 0.06], -0.019],   // the groove down either side of the windpipe
  [[0.072, 2.8, 0.46], [0.024, 0.12, 0.05], -0.014],
  [[0, 2.62, 0.4], [0.036, 0.2, 0.06], 0.013],
];

const VEINS = [1, -1].map((side) => [[0.09 * side, 2.46, 0.35], [0.08 * side, 2.62, 0.38], [0.072 * side, 2.78, 0.44]]);

export function trunkGeometry(look) {
  const skin = loft(TRUNK.map((section) => ({ ...section, color: look.coat })), { radial: 72, steps: 8, paint: bodyPaint(look) });
  const trunk = veined(swollen(skin, TRUNK_LUMPS), look.coat, VEINS, 0.003);
  patterned(trunk, (x, y) => 1 - smooth((y - 2.88) / 0.12));
  return tie(trunk, UP_THE_BACK, { up: true, soft: BACK_SOFT });
}

// The top of the neck from the withers to the poll, as a curve, and how wide the neck is along it.
export function crestOfNeck() {
  const sections = TRUNK.slice(WITHERS);
  const middle = new CatmullRomCurve3(sections.map(({ at }) => new Vector3(...at)));
  const across = new Vector3(1, 0, 0);
  const top = sections.map(({ h, ridge = 0 }, i) => {
    const u = i / (sections.length - 1);
    return new Vector3().crossVectors(middle.getTangent(u), across).multiplyScalar(h + ridge).add(middle.getPoint(u));
  });
  return { line: new CatmullRomCurve3(top), widths: new CatmullRomCurve3(sections.map(({ w }) => new Vector3(w, 0, 0))) };
}

const [X, , Z] = ARM.shoulder;
const FORELEG = [
  { y: 2.46, z: -0.2, inward: 0.16, w: 0.04, h: 0.07 },                // the shoulder blade, lying against the ribs
  { y: 2.38, z: -0.14, inward: 0.1, w: 0.085, h: 0.13 },
  { y: 2.28, z: -0.12, inward: 0.05, w: 0.11, h: 0.14 },            // the point of the shoulder
  { y: 2.15, z: -0.04, inward: 0.01, w: 0.122, h: 0.15, keel: 0.016 },                    // the triceps behind
  { y: 2.0, z: 0, w: 0.112, h: 0.146, keel: 0.022 },
  { y: 1.88, z: -0.002, w: 0.1, h: 0.122, keel: 0.038 },                // the point of the elbow
  { y: 1.79, z: 0.005, w: 0.1, h: 0.118, keel: 0.012 },
  { y: 1.67, z: 0.003, w: 0.082, h: 0.093 },
  { y: 1.55, z: 0, w: 0.061, h: 0.067, square: 0.2 },
  { y: 1.475, z: 0, w: 0.055, h: 0.058, square: 0.3 },
  { y: 1.42, z: 0.004, w: 0.066, h: 0.067, square: 0.45, keel: 0.014 }, // the knee
  { y: 1.365, z: 0, w: 0.06, h: 0.061, square: 0.45, keel: 0.014 },
  { y: 1.31, z: -0.003, w: 0.043, h: 0.048, square: 0.3, keel: 0.008 },
  { y: 1.2, z: -0.004, w: 0.037, h: 0.047, square: 0.2, keel: 0.011 },  // the cannon, and the tendons behind it
  { y: 1.145, z: -0.004, w: 0.042, h: 0.052, keel: 0.009 },
  { y: 1.1, z: -0.002, w: 0.054, h: 0.062, keel: 0.016 },               // the fetlock
  { y: 1.06, z: 0.006, w: 0.044, h: 0.049, keel: 0.005 },               // the pastern
  { y: 1.032, z: 0.012, w: 0.052, h: 0.055 },
  { y: 1.018, z: 0.015, w: 0.061, h: 0.064 },                           // the hoof
  { y: 0.988, z: 0.022, w: 0.067, h: 0.071 },
  { y: 0.96, z: 0.028, w: 0.073, h: 0.079, round: 0.08 },
];
const HEIGHTS = { knee: 1.42, sockTop: 1.17, stockingTop: 1.385, coronet: 1.022 };

const FORELEG_LUMPS = [
  [[0.3, 2.2, 0.33], [0.07, 0.07, 0.06], 0.014],
  [[0.35, 2.1, 0.09], [0.065, 0.12, 0.075], 0.026],     // the triceps, and the groove in front of it
  [[0.365, 2.14, 0.23], [0.045, 0.11, 0.024], -0.018],
  [[0.28, 2.09, 0.36], [0.065, 0.09, 0.05], 0.014],
  [[0.315, 1.77, 0.29], [0.05, 0.085, 0.045], 0.018],   // the muscles of the forearm
  [[0.335, 1.75, 0.195], [0.04, 0.12, 0.018], -0.012],
  [[0.295, 1.73, 0.1], [0.045, 0.095, 0.04], 0.014],
  [[0.25, 1.423, 0.275], [0.036, 0.017, 0.04], 0.008],  // the bones of the knee
  [[0.25, 1.39, 0.27], [0.044, 0.009, 0.04], -0.006],
  [[0.294, 1.24, 0.18], [0.026, 0.09, 0.011], -0.008],
];

function foreleg(look, side) {
  const sections = FORELEG.map(({ y, z, inward = 0, ...shape }) => ({ ...shape, at: [(X - inward) * side, y, Z + z], color: look.coat }));
  const sock = look.socks[side > 0 ? 0 : 1];
  const skin = loft(sections, { radial: 30, steps: 4, paint: legPaint(look, sock, HEIGHTS) });
  const leg = veined(swollen(skin, FORELEG_LUMPS), look.coat, [
    [[0.19 * side, 1.82, 0.3], [0.205 * side, 1.7, 0.28], [0.215 * side, 1.56, 0.25]],
    [[0.335 * side, 1.8, 0.2], [0.315 * side, 1.68, 0.22], [0.295 * side, 1.55, 0.24]],
  ], 0.003);
  patterned(leg, (x, y) => smooth((y - 1.5) / 0.14));
  const name = side > 0 ? 'left' : 'right';
  const chain = ['chest', 2.34, `${name}Shoulder`, 2.12, `${name}Arm`, ARM.elbow[1], `${name}Forearm`, ARM.wrist[1] - 0.02, `${name}Hoof`];
  return tie(leg, chain, { soft: [0.07, 0.12, 0.07, 0.06] });
}

export function forelegsGeometry(look) {
  return mergeGeometries([foreleg(look, 1), foreleg(look, -1)]);
}
