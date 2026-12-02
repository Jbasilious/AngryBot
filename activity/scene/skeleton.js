// Where the joints of a seated horse are, and how to find points on it. In metres from the floor under the
// middle of the chair, facing +Z. The pose assumes the chair stands REACH.chair from a table TABLE.height tall
// (see layout.js). Moving a joint here moves what every gesture in gestures.js reaches for.

import { MathUtils } from 'three';

// Joints off the middle are the left side's; the right side's mirror them across X.
export const HIP = [0, 0.86, -0.04];
export const NECK = [0, 1.9, 0.38];
export const POLL = [0, 2.47, 0.7];
export const DOCK = [0, 0.98, -0.31];
export const TAIL_MIDDLE = [0, 0.62, -0.6];
export const TAIL_END = [0, 0.3, -0.66];
export const SHOULDER = [0.2, 1.74, 0.5];
export const ELBOW = [0.23, 1.45, 0.72];
export const KNEE = [0.21, 1.22, 1.12];
export const FETLOCK = [0.2, 1.165, 1.42];
export const THIGH = [0.18, 0.9, 0.05];
export const STIFLE = [0.44, 0.84, 0.58];

// A point on the head: `along` the face from the poll to the muzzle, `out` of the forehead, `across` to one side.
export function onHead(along, out = 0, across = 0) {
  return [across, POLL[1] - along * 0.866 + out * 0.5, POLL[2] + along * 0.5 + out * 0.866];
}

// A point on the horse's left moved to `side` (1 left, -1 right).
export function onSide(point, side) {
  return [point[0] * side, point[1], point[2]];
}

// Sections drawn on the horse's left, moved to `side`.
export function mirrored(sections, side) {
  return sections.map((section) => ({ ...section, at: onSide(section.at, side) }));
}

// The point `t` of the way from `a` to `b`.
export function between(a, b, t) {
  return [MathUtils.lerp(a[0], b[0], t), MathUtils.lerp(a[1], b[1], t), MathUtils.lerp(a[2], b[2], t)];
}
