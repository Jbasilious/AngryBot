// What an execution sends flying: rock, boards, embers, glass, snow, bone and meat, in their hundreds. They tumble, bounce,
// and lie about for a while.

import {
  BoxGeometry, Color, IcosahedronGeometry, InstancedMesh, MathUtils, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Quaternion,
  TetrahedronGeometry, Vector3,
} from 'three';
import { effects } from '../settings.js';
import { RUBBLE } from '../tuning.js';
import { ROOM, TABLE } from './layout.js';
import { GRAVITY, overTable } from './mess.js';
import { bent, hash, painted, smooth } from './sculpt.js';

const UP = new Vector3(0, 1, 0);
const COAL = new Color(3.2, 0.3, 0.02); // brighter than white, so that it still glows with the room dimmed
const between = MathUtils.randFloat;

// `hot` is the share of a kind that starts out glowing, and `bounce` how much of its speed it keeps when it lands. What
// does not land burns out in the air.
const KINDS = {
  rock: {
    count: 110,
    geometry: charred,
    material: () => new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    size: () => new Vector3(1, between(0.5, 1), between(0.6, 1)).multiplyScalar(between(0.2, 1) ** 2 * 0.17),
    colours: ['#2b201c', '#3a2d27', '#4a3b33'],
    hot: 1, weight: 1, drag: 0.05, bounce: 0.3,
  },
  plank: {
    count: 80,
    geometry: () => new BoxGeometry(2, 2, 2),
    material: () => new MeshStandardMaterial({ roughness: 0.8 }),
    size: () => new Vector3(between(0.05, 1) ** 2 * 0.5 + 0.05, 0.016, between(0.015, 0.06)),
    colours: ['#5a3f2d', '#6b4c36', '#46301f', '#120d0a'],
    hot: 0.3, weight: 1, drag: 0.25, bounce: 0.3,
  },
  bone: {
    count: 70,
    geometry: () => lump(1, 0.5),
    material: () => new MeshStandardMaterial({ roughness: 0.45 }),
    size: () => new Vector3(between(0.5, 1), between(0.2, 0.4), between(0.3, 0.6)).multiplyScalar(between(0.015, 0.045)),
    colours: ['#efe6cf', '#e0d2b0', '#d9a9a0'],
    hot: 0, weight: 1, drag: 0.1, bounce: 0.35,
  },
  meat: {
    count: 170,
    geometry: () => lump(2, 0.4),
    material: () => new MeshStandardMaterial({ roughness: 0.14 }),
    size: () => new Vector3(1, between(0.35, 0.8), between(0.5, 1)).multiplyScalar(between(0.25, 1) ** 2 * 0.07),
    colours: ['#8c1216', '#a3181c', '#6d0a0e', '#c25a5c'],
    hot: 0, weight: 1, drag: 0.1, bounce: 0.04,
  },
  glass: {
    count: 260,
    geometry: () => new TetrahedronGeometry(1, 0),
    material: () => new MeshStandardMaterial({ roughness: 0.05, transparent: true, opacity: 0.55, emissive: '#31414f' }),
    size: () => new Vector3(between(0.3, 1), between(0.02, 0.05), between(0.3, 0.8)).multiplyScalar(between(0.2, 1) ** 2 * 0.13 + 0.006),
    colours: ['#e8f4fb', '#cfe3ef', '#ffffff'],
    hot: 0, weight: 1, drag: 0.15, bounce: 0.3,
  },
  snow: {
    count: 420,
    geometry: () => new IcosahedronGeometry(1, 0),
    material: () => new MeshStandardMaterial({ roughness: 0.9, emissive: '#4a5568' }),
    size: () => new Vector3().setScalar(between(0.004, 0.016)),
    colours: ['#ffffff', '#e8f0fa'],
    hot: 0, weight: 0.12, drag: 1.8, bounce: null,
  },
  ember: {
    count: 260,
    geometry: () => new IcosahedronGeometry(1, 0),
    material: () => new MeshBasicMaterial({ fog: false }),
    size: () => new Vector3().setScalar(between(0.006, 0.022)),
    colours: ['#300400'],
    hot: 1, weight: 0.25, drag: 1.6, bounce: null,
  },
};

// A ball of radius 1, dented by up to `rough`.
function lump(detail, rough) {
  return bent(new IcosahedronGeometry(1, detail), (p) => p.multiplyScalar(1 - rough * hash(p.x, p.y, p.z)));
}

// A lump of rock with a crust over most of it, so that it only glows where it has split.
function charred() {
  return painted(lump(2, 0.3), (colour, p) => colour.setScalar(MathUtils.lerp(0.05, 1, smooth(2.2 * Math.sin(p.x * 4 + 1) * Math.sin(p.y * 4 + 2) * Math.sin(p.z * 4)))));
}

// `meshes` hold the pieces, to be put in the scene.
export function createRubble() {
  const heaps = Object.fromEntries(Object.entries(KINDS).map(([name, kind]) => [name, createHeap(kind)]));
  return {
    meshes: Object.values(heaps).map(({ mesh }) => mesh),
    // `count` pieces of a kind from within `across` of `at`, flying along `way` (a length of 1) at up to `speed`, straying
    // `spread` from it. `hot` is the share of them that glow, if not as many as that kind does.
    burst(kind, at, way, { count, speed, spread, across = 0.2, hot = KINDS[kind].hot }) {
      for (let n = 0; n < count * effects(); n++) heaps[kind].launch(at, way, speed, spread, across, hot);
    },
    update(dt) {
      for (const heap of Object.values(heaps)) heap.update(dt);
    },
  };
}

function createHeap({ count, geometry, material, size, colours, weight, drag, bounce }) {
  const lands = bounce !== null;
  const mesh = new InstancedMesh(geometry(), material(), count);
  const pieces = Array.from({ length: count }, (_, n) => {
    mesh.setColorAt(n, COAL);
    return {
      at: new Vector3(), velocity: new Vector3(), turn: new Quaternion(), axis: new Vector3(), spin: 0, size: new Vector3(),
      cold: new Color(), glow: 0, age: 0, lasts: 0, lying: false,
    };
  });
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = lands;
  mesh.visible = false;
  let next = 0;
  const matrix = new Matrix4();
  const step = new Quaternion();
  const shown = new Vector3();
  const colour = new Color();

  function launch(at, way, speed, spread, across, hot) {
    const p = pieces[next];
    next = (next + 1) % count;
    p.at.randomDirection().multiplyScalar(across * Math.random()).add(at);
    p.velocity.randomDirection().multiplyScalar(spread * Math.random()).add(way).multiplyScalar(speed * between(0.25, 1));
    p.turn.random();
    p.axis.randomDirection();
    p.spin = between(4, 16);
    p.size.copy(size());
    p.cold.set(colours[Math.floor(Math.random() * colours.length)]);
    p.glow = Math.random() < hot ? between(0.6, 1) : 0;
    p.age = 0;
    p.lasts = lands ? RUBBLE.lies * between(0.85, 1) : between(0.5, 2);
    p.lying = false;
    mesh.visible = true;
  }

  function fly(p, dt) {
    const above = p.at.y > TABLE.height - 0.02;
    p.velocity.y -= GRAVITY * weight * dt;
    p.velocity.multiplyScalar(1 - drag * dt);
    p.at.addScaledVector(p.velocity, dt);
    p.turn.premultiply(step.setFromAxisAngle(p.axis, p.spin * dt));
    if (p.at.x < ROOM.west + 0.1 || p.at.x > ROOM.east - 0.1) p.velocity.x *= -0.4;
    if (p.at.z < ROOM.north + 0.1 || p.at.z > ROOM.south - 0.1) p.velocity.z *= -0.4;
    p.at.x = MathUtils.clamp(p.at.x, ROOM.west + 0.1, ROOM.east - 0.1);
    p.at.z = MathUtils.clamp(p.at.z, ROOM.north + 0.1, ROOM.south - 0.1);
    if (!lands) return;
    if (p.at.y > ROOM.wallHeight - 0.2) p.velocity.y = Math.min(p.velocity.y, -0.4 * p.velocity.y);
    land(p, above && overTable(p.at) ? TABLE.height : 0);
  }

  // Bounces until it has too little left in it to, and then lies there: on the table only until the cards need it.
  function land(p, ground) {
    const floor = ground + p.size.y;
    if (p.at.y > floor) return;
    p.at.y = floor;
    p.lying = p.velocity.y > -1.2;
    p.velocity.multiplyScalar(0.55).setY(-bounce * p.velocity.y);
    p.spin *= 0.6;
    if (p.lying && ground) p.lasts = Math.min(p.lasts, p.age + RUBBLE.liesOnTable * between(0.7, 1));
  }

  // Over flat, whichever way round it has come to lie.
  const heading = new Vector3();
  function settle(p, dt) {
    heading.set(1, 0, 0).applyQuaternion(p.turn);
    step.setFromAxisAngle(UP, Math.atan2(-heading.z, heading.x));
    p.turn.slerp(step, 1 - Math.exp(-16 * dt));
  }

  function update(dt) {
    if (!mesh.visible) return;
    let left = 0;
    pieces.forEach((p, n) => {
      p.age += dt;
      if (p.age < p.lasts) {
        left++;
        if (p.lying) settle(p, dt);
        else fly(p, dt);
      }
      const going = MathUtils.clamp((p.lasts - p.age) / 0.4, 0, 1);
      matrix.compose(p.at, p.turn, shown.copy(p.size).multiplyScalar(going));
      mesh.setMatrixAt(n, matrix);
      const heat = p.glow * Math.max(0, 1 - p.age / (lands ? RUBBLE.glows : p.lasts || 1));
      mesh.setColorAt(n, colour.copy(p.cold).lerp(COAL, heat * heat));
    });
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    mesh.visible = left > 0;
  }

  return { mesh, launch, update };
}
