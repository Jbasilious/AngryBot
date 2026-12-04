// The horse's bones, as it is modelled: stood up straight, forelegs hanging as arms, in metres from the top of the board. It faces
// +Z with its left at +X, which is where the board's nose goes. Every bone lies unturned in this pose, so posing one is
// just saying where it is and which way it has turned.

import { Bone, Float32BufferAttribute, MathUtils, Skeleton, Uint16BufferAttribute } from 'three';

// A hind leg's `knee` is its stifle, up in the flank; the joint halfway down that bends back is its hock.
export const LEG = { hip: [0.17, 1.33, 0], knee: [0.17, 0.935, 0.01], hock: [0.17, 0.525, 0], ankle: [0.17, 0.165, 0], thigh: 0.395, shin: 0.41, cannon: 0.36 };
export const ARM = { shoulder: [0.25, 2.2, 0.22], elbow: [0.25, 1.86, 0.22], wrist: [0.25, 1.42, 0.22], upper: 0.34, fore: 0.44, hoof: 0.46 };
export const PELVIS = [0, 1.37, 0];
export const SPINE = [0, 1.62, 0.01];
export const CHEST = [0, 1.98, 0.03];
export const NECK = [0, 2.36, 0.08];
export const CREST = [0, 2.7, 0.25];
export const POLL = [0, 3.03, 0.45];
export const HEAD_SIZE = 0.95; // of the head as it is modelled in head.js
export const BOOT_SIZE = 1.22; // and of the boots and the bindings they go in
export const TAIL = [0, 1.46, -0.32];
export const TAIL_SEGMENTS = 5;
export const TAIL_SEGMENT = 0.21;

const sided = (point, side) => [point[0] * side, point[1], point[2]];

// Left is the front side while riding nose first.
const PLACES = {
  pelvis: PELVIS, spine: SPINE, chest: CHEST, neck: NECK, crest: CREST, head: POLL,
  leftThigh: LEG.hip, leftShin: LEG.knee, leftCannon: LEG.hock, leftFoot: LEG.ankle,
  rightThigh: sided(LEG.hip, -1), rightShin: sided(LEG.knee, -1), rightCannon: sided(LEG.hock, -1), rightFoot: sided(LEG.ankle, -1),
  leftShoulder: ARM.shoulder, leftArm: ARM.shoulder, leftForearm: ARM.elbow, leftHoof: ARM.wrist,
  rightShoulder: sided(ARM.shoulder, -1), rightArm: sided(ARM.shoulder, -1), rightForearm: sided(ARM.elbow, -1), rightHoof: sided(ARM.wrist, -1),
};
for (let i = 0; i < TAIL_SEGMENTS; i++) PLACES[`tail${i}`] = [TAIL[0], TAIL[1] - i * TAIL_SEGMENT, TAIL[2]];

const ORDER = Object.keys(PLACES);

export function createSkeleton(root) {
  const bones = {};
  for (const name of ORDER) {
    const bone = new Bone();
    bone.position.set(...PLACES[name]);
    bones[name] = bone;
    root.add(bone);
  }
  root.updateMatrixWorld(true);
  return { bones, skeleton: new Skeleton(ORDER.map((name) => bones[name])) };
}

// Ties every vertex of a geometry to its bones. `chain` runs down the body (or `up` it) as [bone, height, bone, height,
// bone ...], each bone handing over to the next round that height, `soft` metres either side of it (or a list, one for each).
export function tie(geometry, chain, { soft = 0.075, up = false } = {}) {
  const { position } = geometry.attributes;
  const indices = new Uint16Array(position.count * 4);
  const weights = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    let bone = 0;
    let next = 0;
    for (let joint = 1; joint < chain.length; joint += 2) {
      const reach = soft[(joint - 1) / 2] ?? soft;
      const past = ((up ? y - chain[joint] : chain[joint] - y) + reach) / (2 * reach);
      if (past <= 0) break;
      bone = joint - 1;
      next = MathUtils.smoothstep(past, 0, 1);
    }
    indices[i * 4] = ORDER.indexOf(chain[bone]);
    indices[i * 4 + 1] = ORDER.indexOf(chain[Math.min(bone + 2, chain.length - 1)]);
    weights[i * 4] = 1 - next;
    weights[i * 4 + 1] = next;
  }
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4));
  return geometry;
}
