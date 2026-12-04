// The pine forest either side of the course, every tree weighed down with snow.

import {
  Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seededRandom } from '../../scene/random.js';
import { COURSE, ease, halfWidth, hills } from '../course.js';
import { landscape } from './snow.js';

const UP = new Vector3(0, 1, 0);
const DARK = new Color('#1c3330');
const SNOW = new Color('#eef3ff');
const BARK = new Color('#3a2a22');

export function createTrees(quality) {
  const spots = scatter(quality === 'high' ? 3200 : 1300);
  const trees = new InstancedMesh(pine(), new MeshLambertMaterial({ vertexColors: true }), spots.length);
  const turn = new Quaternion();
  const matrix = new Matrix4();
  const shade = new Color();
  spots.forEach(({ x, z, tall, wide, spin, light }, i) => {
    turn.setFromAxisAngle(UP, spin);
    matrix.compose(new Vector3(x, landscape(x, z) - 0.4, z), turn, new Vector3(wide, tall, wide));
    trees.setMatrixAt(i, matrix);
    trees.setColorAt(i, shade.setScalar(light));
  });
  trees.castShadow = quality === 'high';
  trees.frustumCulled = false;
  return trees;
}

// Clear of the course, the crowd's terraces and the grandstand, in clumps that thin out away from the course.
function scatter(count) {
  const random = seededRandom(77);
  const spots = [];
  for (let tries = 0; spots.length < count && tries < count * 12; tries++) {
    const z = -120 + random() * 1250;
    const clear = halfWidth(z) + 15 + 48 * ease((z - COURSE.lip + 40) / 70);
    const x = (random() < 0.5 ? -1 : 1) * (clear + random() ** 1.7 * 420);
    if (z > 985 && Math.abs(x) < 190) continue;
    if (hills(x / 60 + 4, z / 60) < 0.34) continue;
    const size = 0.75 + random() * 0.75;
    spots.push({ x, z, tall: size * (0.9 + random() * 0.3), wide: size, spin: random() * 6.3, light: 0.75 + random() * 0.4 });
  }
  return spots;
}

// Three skirts of branches, dark underneath and white on top.
function pine() {
  const skirts = [[2.5, 4.6, 3.4], [1.95, 4.2, 6], [1.3, 3.9, 8.6]].map(([radius, height, y], i) => {
    const cone = new ConeGeometry(radius, height, 7, 2, true).rotateY(i * 0.5).translate(0, y, 0);
    return shaded(cone, (at) => DARK.clone().lerp(SNOW, 0.85 * ease((at - (y - height / 2)) / height / 0.5 - 0.24)));
  });
  const trunk = shaded(new CylinderGeometry(0.2, 0.28, 2.4, 5, 1, true).translate(0, 0.9, 0), () => BARK);
  return mergeGeometries([...skirts, trunk]);
}

function shaded(geometry, colourAt) {
  const { position } = geometry.attributes;
  const colours = [];
  for (let i = 0; i < position.count; i++) colours.push(...colourAt(position.getY(i)).toArray());
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  return geometry;
}
