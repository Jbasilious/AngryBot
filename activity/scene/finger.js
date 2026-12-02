// The opposable hoof: a single knuckled digit folded away inside the right forehoof, out only for making a point.
// It grows along +Z from its root at the origin, the way the hoof's toe points.

import { CapsuleGeometry, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { painted } from './sculpt.js';

const horn = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });

const digit = mergeGeometries([
  painted(new CapsuleGeometry(0.017, 0.05, 4, 10).rotateX(Math.PI / 2).translate(0, 0, 0.04), '#3b302a'),
  painted(new SphereGeometry(0.02, 10, 6).translate(0, 0, 0.062), '#3b302a'), // the knuckle
  painted(new CapsuleGeometry(0.015, 0.045, 4, 10).rotateX(Math.PI / 2).translate(0, 0, 0.1), '#3b302a'),
  painted(new SphereGeometry(0.013, 10, 6).scale(1, 0.5, 1.3).translate(0, 0.009, 0.122), '#8d7a68'), // the nail
]);

export function createFinger() {
  const finger = new Mesh(digit, horn);
  finger.castShadow = true;
  finger.visible = false;
  return finger;
}
