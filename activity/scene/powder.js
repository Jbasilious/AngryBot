// A bump of ketamine heaped on the back of the right forehoof. It shrinks about its foot as it goes up the nose.

import { Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bent, hash } from './sculpt.js';

const powder = new MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.25 });

const heap = bent(new SphereGeometry(0.06, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), (point) => {
  const lump = 0.8 + 0.4 * hash(Math.round(point.x * 60), Math.round(point.y * 60), Math.round(point.z * 60));
  point.set(point.x * lump, point.y * 1.1 * lump, point.z * 1.2 * lump);
});
const crumbs = [[0.06, 0.05], [-0.055, 0.07], [0.045, -0.085], [-0.06, -0.05]].map(([x, z], i) => (
  new SphereGeometry(0.008 + 0.002 * i, 6, 4).translate(x, 0.004, z)
));
const bump = mergeGeometries([heap, ...crumbs]);

export function createPowder() {
  const mesh = new Mesh(bump, powder);
  mesh.visible = false;
  return mesh;
}
