// How the things in clutter.js look: one model of each kind, drawn wherever there is one. They face up the hill, the
// way a horse comes at them.

import { Color, DynamicDrawUsage, InstancedMesh, Matrix4, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { painted } from '../../scene/sculpt.js';
import { KINDS } from '../clutter.js';
import { OUTFITS, jerry, pole, ski } from './jerry.js';
import { bottle, bottleMaterial } from './malort.js';
import { createBuilder } from './venue/builder.js';

const ONE = new Vector3(1, 1, 1);

function beachBall() {
  const colours = ['#ff3b4e', '#ffffff', '#ffd21a', '#ffffff', '#14a8f0', '#ffffff'];
  const { radius } = KINDS.ball;
  return [
    ...colours.map((colour, i) => painted(new SphereGeometry(radius, 5, 18, (i * Math.PI) / 3, Math.PI / 3), colour)),
    painted(new TorusGeometry(0.16, 0.06, 8, 16).rotateX(Math.PI / 2).translate(0, radius, 0), '#ffffff'),
  ];
}

function toilet() {
  const builder = createBuilder();
  const [x, y, z] = KINDS.toilet.half;
  builder.box([0, -0.06, 0], [2 * x, 2 * y - 0.14, 2 * z], '#1263c8');
  builder.box([0, y - 0.08, 0], [2 * x + 0.1, 0.16, 2 * z + 0.1], '#eef2fa');
  builder.box([0, -y + 0.05, 0], [2 * x + 0.08, 0.1, 2 * z + 0.08], '#20242e');
  for (const side of [-1, 1]) {
    for (const edge of [-1, 1]) builder.box([side * x, -0.06, edge * z], [0.1, 2 * y - 0.14, 0.1], '#0d4c9c');
  }
  builder.box([0, -0.12, z], [2 * x - 0.24, 2 * y - 0.44, 0.05], '#2f86ee');
  builder.box([0.36, -0.1, z + 0.04], [0.06, 0.2, 0.05], '#eef2fa');
  builder.box([0.2, 0.05, z + 0.03], [0.14, 0.08, 0.03], '#e0262c');
  builder.box([0, 0.62, z + 0.03], [0.5, 0.36, 0.02], '#ffffff');
  for (const i of [-1, 0, 1]) builder.box([0.14 * i, 0.62, z + 0.045], [0.07, 0.22, 0.01], '#1263c8');
  for (const i of [0, 1, 2]) builder.box([0, 0.86 + 0.06 * i, z + 0.03], [0.7, 0.025, 0.02], '#0d4c9c');
  builder.beam([0.4, y, -0.4], [0.4, y + 0.35, -0.4], 0.1, '#20242e');
  return builder.geometry();
}

const plain = (roughness) => () => new MeshStandardMaterial({ vertexColors: true, roughness });
const outfitOf = ({ pile }) => pile.number % OUTFITS.length;

// `only` is which things of a kind wear a model, and `tint` colours each by itself.
const MODELS = [
  ...OUTFITS.map((outfit, i) => ({ kind: 'jerry', model: () => jerry(outfit), material: plain(0.7), only: (thing) => outfitOf(thing) === i })),
  { kind: 'ski', model: ski, material: plain(0.4), tint: (thing) => OUTFITS[outfitOf(thing)].skis },
  { kind: 'pole', model: pole, material: plain(0.5) },
  { kind: 'malort', model: bottle, material: bottleMaterial },
  { kind: 'ball', model: () => mergeGeometries(beachBall()), material: plain(0.35) },
  { kind: 'toilet', model: toilet, material: plain(0.35) },
];

// Returns the meshes, and `update`, which moves them to where the clutter has got to.
export function drawClutter(clutter) {
  const matrix = new Matrix4();
  const kinds = MODELS.map(({ kind, model, material, tint, only = () => true }) => {
    const things = clutter.things.filter((thing) => thing.kind === kind && only(thing));
    const mesh = new InstancedMesh(model(), material(), things.length);
    if (tint) things.forEach((thing, i) => mesh.setColorAt(i, new Color(tint(thing))));
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return { mesh, things };
  });

  return {
    meshes: kinds.map(({ mesh }) => mesh),
    update() {
      for (const { mesh, things } of kinds) {
        things.forEach((thing, i) => {
          if (!thing.moved) return;
          mesh.setMatrixAt(i, matrix.compose(thing.at, thing.turned, ONE));
          mesh.instanceMatrix.needsUpdate = true;
          thing.moved = false;
        });
      }
    },
  };
}
