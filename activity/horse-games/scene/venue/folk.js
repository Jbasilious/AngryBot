// A spectator: a horse standing up like a person, in a puffer jacket and scarf, in a beanie or a cowboy hat, with a
// long head, ears and a mane. Built from a few tubes. Every vertex says which part of the outfit it is (`part.x`:
// a SLOT), which hat or prop it belongs to (`part.y`: 0 always, 1 beanie, 2 cowboy hat, 3 foam hoof, 4 white blaze) and which arm
// it hangs from (`part.z`: -1, 0 or 1), so one shader can dress and move thousands of them.

import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const SLOT = { coat: 0, jacket: 1, accent: 2, pants: 3, mane: 4, muzzle: 5, hoof: 6, eye: 7, hat: 8, blaze: 9 };
export const SHOULDER = { x: 0.3, y: 1.45 };

const AXIS = new Vector3();
const SIDE = new Vector3();
const UP = new Vector3();
const FIRST = new Vector3(1, 0, 0);

// A ring is [x, y, z, across, deep, shade]; the tube runs through the rings in order and is closed at both ends.
function tube(rings, sides, slot, { variant = 0, arm = 0, start = false, end = false } = {}) {
  const positions = [];
  const shades = [];
  const index = [];
  rings.forEach((ring, i) => {
    const from = rings[Math.max(i - 1, 0)];
    const to = rings[Math.min(i + 1, rings.length - 1)];
    AXIS.set(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
    SIDE.copy(FIRST).addScaledVector(AXIS, -AXIS.x).normalize();
    UP.crossVectors(AXIS, SIDE);
    for (let s = 0; s < sides; s++) {
      const angle = (s / sides) * Math.PI * 2 + Math.PI / sides;
      const across = Math.cos(angle) * ring[3];
      const deep = Math.sin(angle) * ring[4];
      positions.push(ring[0] + SIDE.x * across + UP.x * deep, ring[1] + SIDE.y * across + UP.y * deep, ring[2] + SIDE.z * across + UP.z * deep);
      shades.push(ring[5], ring[5], ring[5]);
    }
  });
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < sides; s++) {
      const a = r * sides + s;
      const b = r * sides + ((s + 1) % sides);
      index.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  const cap = (ring, at, flip) => {
    const centre = positions.length / 3;
    positions.push(ring[0], ring[1], ring[2]);
    shades.push(ring[5], ring[5], ring[5]);
    for (let s = 0; s < sides; s++) {
      const a = at + s;
      const b = at + ((s + 1) % sides);
      index.push(centre, flip ? b : a, flip ? a : b);
    }
  };
  if (start) cap(rings[0], 0, true);
  if (end) cap(rings[rings.length - 1], (rings.length - 1) * sides, false);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(shades, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const count = positions.length / 3;
  geometry.setAttribute('part', new Float32BufferAttribute(Array.from({ length: count }, () => [slot, variant, arm, 0]).flat(), 4));
  return geometry;
}

const mirrored = (rings, side) => rings.map(([x, ...rest]) => [x * side, ...rest]);

// `detail` 1 is the model for the nearest rows, 0 the one for the back of the terraces. Only ends that can be seen
// are closed.
export function horseFolk(detail) {
  const sides = detail ? 8 : 4;
  const limb = detail ? 6 : 4;
  const skull = detail
    ? [[0, 1.58, 0.03, 0.105, 0.115, 1], [0, 1.78, 0.05, 0.095, 0.105, 1], [0, 1.95, 0.08, 0.115, 0.14, 1], [0, 1.8, 0.22, 0.125, 0.135, 0.95], [0, 1.62, 0.34, 0.1, 0.11, 0.95], [0, 1.47, 0.43, 0.085, 0.09, 0.9]]
    : [[0, 1.58, 0.03, 0.105, 0.115, 1], [0, 1.95, 0.08, 0.115, 0.14, 1], [0, 1.45, 0.44, 0.09, 0.1, 0.9]];
  const parts = [
    tube([[0, 0.02, 0, 0.19, 0.12, 0.8], [0, 0.95, 0, 0.19, 0.14, 1]], sides, SLOT.pants),
    tube([[0, 0.8, 0, 0.27, 0.17, 0.85], [0, 1.02, 0, 0.3, 0.19, 1], ...(detail ? [[0, 1.2, 0, 0.31, 0.2, 0.8], [0, 1.26, 0, 0.31, 0.2, 1], [0, 1.38, 0, 0.3, 0.19, 1]] : []), [0, 1.52, 0, 0.27, 0.17, 0.92]], sides, SLOT.jacket),
    tube([[0, 1.5, 0.02, 0.15, 0.13, 1], [0, 1.6, 0.04, 0.155, 0.135, 0.8]], sides, SLOT.accent),
    tube(skull, sides, SLOT.coat, { end: !detail }),
    tube([[0, 2.0, -0.01, 0.025, 0.04, 0.5], [0, 1.93, -0.07, 0.04, 0.06, 0.5], ...(detail ? [[0, 1.55, -0.1, 0.04, 0.06, 0.5]] : [])], 3, SLOT.mane),
  ];
  if (detail) {
    parts.push(tube(skull.slice(2).map(([x, y, z, across, deep]) => [x, y + deep * 0.5, z + deep * 0.9, across * 0.28, deep * 0.2, 1]), 4, SLOT.blaze, { variant: 4 }));
    parts.push(tube([[0, 1.5, 0.41, 0.092, 0.1, 0.6], [0, 1.37, 0.49, 0.088, 0.09, 0.5]], sides, SLOT.muzzle, { end: true }));
  }
  for (const side of [-1, 1]) {
    const sleeve = [[SHOULDER.x, SHOULDER.y, 0, 0.09, 0.09, 1], [SHOULDER.x + 0.05, 0.98, 0.04, 0.075, 0.075, 1]];
    const hand = [[SHOULDER.x + 0.05, 0.98, 0.04, 0.06, 0.06, 0.9], [SHOULDER.x + 0.05, 0.84, 0.04, 0.05, 0.05, 0.8]];
    parts.push(tube(mirrored(detail ? sleeve : [sleeve[0], hand[1]], side), limb, SLOT.jacket, { arm: side, end: !detail }));
    if (detail) parts.push(tube(mirrored(hand, side), limb, SLOT.hoof, { arm: side, end: true }));
    parts.push(tube(mirrored([[0.07, 2.0, 0.08, 0.045, 0.035, 1], [0.1, 2.19, 0.06, 0.004, 0.004, 1]], side), 3, SLOT.coat));
    if (detail) {
      parts.push(tube(mirrored([[SHOULDER.x + 0.05, 0.9, 0.06, 0.15, 0.12, 1], [SHOULDER.x + 0.05, 0.65, 0.06, 0.09, 0.07, 1]], side), limb, SLOT.accent, { variant: 3, arm: side, end: true }));
      parts.push(tube(mirrored([[0.118, 1.84, 0.2, 0.02, 0.02, 0.2], [0.132, 1.84, 0.2, 0.02, 0.02, 0.2]], side), 4, SLOT.eye));
    }
  }
  parts.push(
    tube(
      detail
        ? [[0, 1.95, 0.08, 0.12, 0.14, 0.9], [0, 2.03, 0.08, 0.1, 0.12, 1], [0, 2.11, 0.08, 0.04, 0.05, 1]]
        : [[0, 1.95, 0.08, 0.12, 0.14, 0.9], [0, 2.1, 0.08, 0.05, 0.06, 1]],
      sides,
      SLOT.accent,
      { variant: 1, end: true },
    ),
    tube([[0, 2.07, 0.08, 0.27, 0.27, 0.8], [0, 2.09, 0.08, 0.27, 0.27, 1]], sides, SLOT.hat, { variant: 2, end: true }),
  );
  if (detail) parts.push(tube([[0, 2.08, 0.08, 0.065, 0.075, 0.8], [0, 2.19, 0.08, 0.055, 0.065, 1]], sides, SLOT.hat, { variant: 2, end: true }));
  return mergeGeometries(parts);
}
