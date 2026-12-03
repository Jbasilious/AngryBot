// Bodies in pieces: a horse's, taken off at every joint it has, and a skier's. Each piece is an object in the scene with its
// origin in its middle and its long way along X, ragged where it came off, for the mess to throw about.

import { Box3, CylinderGeometry, Group, MathUtils, Mesh, Plane, Quaternion, SphereGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bent, hash, painted } from './sculpt.js';
import { flesh, sliced } from './wounds.js';

const ALONG = new Vector3(1, 0, 0);
const UP = new Vector3(0, 1, 0);
// Where the trunk is cut through, from its bottom to its top, and how far the cuts may be out of level.
const CUTS = [0.36, 0.68];
const ASKEW = 0.35;
// How thick a horse is where each of these comes off it.
const THICK = { head: 0.1, neck: 0.15, shoulders: 0.11, elbows: 0.075, hips: 0.14, shins: 0.085, tail: 0.05 };

const gristle = modelGristle();

// Everything on `rig`, as it is posed at that moment, in pieces: { head, hat, pieces }, the pieces being all of it but those.
// Its trunk takes the longest, so `trunk` is that already carved.
export function dismember(scene, rig, trunk) {
  const [hat] = rig.hat.children;
  scene.attach(hat);
  const ends = [rig.head, rig.neck, ...rig.shoulders, ...rig.elbows, ...rig.hips, ...rig.shins];
  const off = (joint, thick) => tornOff(scene, joint, still(joint, ends), thick);
  return {
    hat,
    head: off(rig.head, THICK.head),
    pieces: [
      off(rig.neck, THICK.neck),
      off(rig.tail[0], THICK.tail),
      ...['shoulders', 'elbows', 'hips', 'shins'].flatMap((name) => rig[name].map((joint) => off(joint, THICK[name]))),
      ...trunk.map((chunk) => chunkOf(scene, rig.torso, chunk)),
    ],
  };
}

// One of a skier's `parts` (see skier.js), or several that stay together, the first of which came off something. One that is
// `upright` is not turned to have its long way along X.
export function tornFrom(scene, [first, ...others], upright = false) {
  const { group, torn } = first;
  group.updateWorldMatrix(true, false);
  for (const other of others) group.attach(other.group);
  scene.attach(group);
  return pieceOf(scene, group, torn, upright && group.quaternion);
}

// What hangs on `joint`, down to whichever of `ends` come next, on copies of the joints that nothing moves any more.
function still(joint, ends) {
  const copy = new Group();
  copy.position.copy(joint.position);
  copy.rotation.copy(joint.rotation);
  copy.scale.copy(joint.scale);
  copy.visible = joint.visible;
  for (const child of [...joint.children]) {
    if (!ends.includes(child)) copy.add(child.isGroup ? still(child, ends) : child);
  }
  return copy;
}

function tornOff(scene, joint, limb, thick) {
  joint.matrixWorld.decompose(limb.position, limb.quaternion, limb.scale);
  scene.add(limb);
  return pieceOf(scene, limb, thick);
}

// `limb`, whose origin is where it came off, hung on something with its origin in its middle.
function pieceOf(scene, limb, thick, turn) {
  limb.updateMatrixWorld(true);
  const middle = limb.worldToLocal(new Box3().setFromObject(limb).getCenter(new Vector3()));
  if (thick) limb.add(stump(thick, middle.clone().normalize()));
  const along = middle.clone().transformDirection(limb.matrixWorld);
  return centred(scene, limb, limb.localToWorld(middle), turn || new Quaternion().setFromUnitVectors(ALONG, along));
}

function centred(scene, object, middle, turn) {
  const piece = new Group();
  piece.position.copy(middle);
  piece.quaternion.copy(turn);
  scene.add(piece);
  piece.updateMatrixWorld();
  piece.attach(object);
  return piece;
}

// A torn end `thick` across, with the bone out of it, the rest of the limb going off along `reach`.
function stump(thick, reach) {
  const mesh = new Mesh(gristle, flesh);
  mesh.scale.setScalar(thick);
  mesh.quaternion.setFromUnitVectors(UP, reach.negate());
  mesh.castShadow = true;
  return mesh;
}

function modelGristle() {
  const speck = (p) => hash(Math.round(p.x * 6), Math.round(p.y * 6), Math.round(p.z * 6));
  const meat = bent(new SphereGeometry(1, 18, 14), (p) => p.multiplyScalar(0.75 + 0.5 * speck(p)));
  const bone = new CylinderGeometry(0.2, 0.24, 1.5, 10).translate(0, 0.75, 0);
  const knuckle = [1, -1].map((side) => new SphereGeometry(0.24, 10, 8).translate(side * 0.15, 1.5, 0));
  return mergeGeometries([
    painted(meat, (colour, p) => colour.set(['#5c0a0d', '#8c1216', '#a3181c', '#c25a5c'][Math.floor(speck(p) * 3.99)])),
    ...[bone, ...knuckle].map((part) => painted(part, '#e6d8b8')),
  ]);
}

// A trunk, cut through like a ham, for `dismember`.
export function carve({ geometry }) {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const parts = [];
  let left = { shape: geometry, cuts: [] };
  for (const at of CUTS) {
    const normal = new Vector3(MathUtils.randFloatSpread(ASKEW), 1, MathUtils.randFloatSpread(ASKEW)).normalize();
    const through = new Vector3(0, MathUtils.lerp(min.y, max.y, at), (min.z + max.z) / 2);
    const { above, below, ends, torn } = sliced(left.shape, new Plane().setFromNormalAndCoplanarPoint(normal, through));
    const down = normal.clone().negate();
    parts.push({ shape: below, cuts: [...left.cuts, ends(normal), torn(normal)] });
    left = { shape: above, cuts: [ends(down), torn(down)] };
  }
  return [...parts, left];
}

function chunkOf(scene, torso, { shape, cuts }) {
  const chunk = new Group().add(new Mesh(shape, torso.material), ...cuts.map((cut) => new Mesh(cut, flesh)));
  for (const mesh of chunk.children) mesh.castShadow = mesh.receiveShadow = true;
  torso.matrixWorld.decompose(chunk.position, chunk.quaternion, chunk.scale);
  scene.add(chunk);
  chunk.updateMatrixWorld(true);
  return centred(scene, chunk, new Box3().setFromObject(chunk).getCenter(new Vector3()), chunk.quaternion);
}
