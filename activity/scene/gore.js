// Blood: drops in the air, the stains they leave on the floor, the walls, the ceiling and the table, and a pool of it on
// the floor, all of which dry up and go after a while.

import {
  CanvasTexture, IcosahedronGeometry, InstancedMesh, MathUtils, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion,
  SRGBColorSpace, Vector3,
} from 'three';
import { effects } from '../settings.js';
import { GORE } from '../tuning.js';
import { ROOM, TABLE, TRAPDOOR } from './layout.js';
import { GRAVITY, overTable } from './mess.js';
import { seededRandom } from './random.js';
import { hash, smooth } from './sculpt.js';

const DROPS = 2600;
const STAINS = 1500;
const POOL = 8; // metres across, as far as it ever spreads
const POOL_SPREADS = 7; // seconds
const RUNS_FROM = 0.018; // a drop this big runs down the wall it hits
const FACING = new Vector3(0, 0, 1);
const UP = new Vector3(0, 1, 0);
const DOWN = new Vector3(0, -1, 0);
const CLEAR_OF_WALL = 0.02; // the panelling stands a little proud of the plaster

export function createGore(scene) {
  const blood = new MeshStandardMaterial({ color: '#86090e', roughness: 0.16 });
  const drops = instances(new IcosahedronGeometry(1, 1), blood, DROPS);
  drops.castShadow = true;
  const stained = new MeshStandardMaterial({
    map: paintStain(), roughness: 0.1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const stains = instances(new PlaneGeometry(2, 2), stained, STAINS);
  stains.receiveShadow = true;
  const pool = createPool();
  scene.add(drops, stains, pool);

  const flying = Array.from({ length: DROPS }, () => ({ at: new Vector3(), velocity: new Vector3(), size: 0, marks: 0, alive: false }));
  const lying = Array.from({ length: STAINS }, () => ({ at: new Vector3(), turn: new Quaternion(), size: 0, grow: 1, runs: 0, age: 0, lasts: 0, onTable: false }));
  let nextDrop = 0;
  let nextStain = 0;
  let wet = 0; // seconds until there is nothing left to show
  let pooled = Infinity; // seconds since there was a pool
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const size = new Vector3();
  const heading = new Vector3();
  const spin = new Quaternion();

  function drop(at, velocity, radius, marks) {
    const d = flying[nextDrop];
    nextDrop = (nextDrop + 1) % DROPS;
    d.at.copy(at);
    d.velocity.copy(velocity);
    d.size = radius;
    d.marks = marks;
    d.alive = true;
    wet = Math.max(wet, 5);
  }

  // A stain of `radius` at `at` on a surface facing `normal`, spreading to its full size over `grow` seconds. One that
  // `runs` is a trickle instead, going that many metres down the wall.
  function stain(at, normal, radius, grow = 0.15, runs = 0) {
    const s = lying[nextStain];
    nextStain = (nextStain + 1) % STAINS;
    s.at.copy(at).addScaledVector(normal, 0.001 + 0.000001 * nextStain);
    s.turn.setFromUnitVectors(FACING, normal);
    if (!runs) s.turn.multiply(spin.setFromAxisAngle(FACING, Math.random() * Math.PI * 2));
    s.runs = runs;
    s.size = radius;
    s.grow = grow;
    s.age = 0;
    s.onTable = normal.y > 0.5 && at.y > TABLE.height / 2;
    s.lasts = (s.onTable ? GORE.driesOnTable : GORE.dries) * MathUtils.randFloat(0.8, 1.2);
    wet = Math.max(wet, s.lasts + GORE.fades);
  }

  // What a drop going from `from` to `at` has just run into, if anything: where it meets it goes into `at`.
  const normal = new Vector3();
  function surfaceHit(from, at) {
    const overhead = underTrapdoor(at) ? ROOM.wallHeight - TRAPDOOR.drop : ROOM.wallHeight;
    if (at.x < ROOM.west + CLEAR_OF_WALL) normal.set(1, 0, 0);
    else if (at.x > ROOM.east - CLEAR_OF_WALL) normal.set(-1, 0, 0);
    else if (at.z < ROOM.north + CLEAR_OF_WALL) normal.set(0, 0, 1);
    else if (at.z > ROOM.south - CLEAR_OF_WALL) normal.set(0, 0, -1);
    else if (from.y >= TABLE.height && at.y < TABLE.height && overTable(at)) {
      at.y = TABLE.height;
      return UP;
    } else if (at.y < 0) {
      at.y = 0;
      return UP;
    } else if (at.y > overhead) {
      at.y = overhead;
      return DOWN;
    } else return null;
    at.x = MathUtils.clamp(at.x, ROOM.west + CLEAR_OF_WALL, ROOM.east - CLEAR_OF_WALL);
    at.z = MathUtils.clamp(at.z, ROOM.north + CLEAR_OF_WALL, ROOM.south - CLEAR_OF_WALL);
    return normal;
  }

  const before = new Vector3();
  function fly(d, dt) {
    before.copy(d.at);
    d.velocity.y -= GRAVITY * dt;
    d.at.addScaledVector(d.velocity, dt);
    const hit = surfaceHit(before, d.at);
    if (!hit) return;
    const marked = Math.random() < d.marks;
    if (hit === DOWN) {
      if (marked && !underTrapdoor(d.at)) stain(d.at, hit, d.size * MathUtils.randFloat(3, 7));
      d.velocity.set(d.velocity.x * 0.3, -0.5, d.velocity.z * 0.3); // and rains back down
      return;
    }
    d.alive = false;
    if (!marked) return;
    stain(d.at, hit, d.size * MathUtils.randFloat(3, 7));
    if (hit !== UP && d.size > RUNS_FROM) stain(d.at, hit, d.size * MathUtils.randFloat(0.5, 0.9), MathUtils.randFloat(2, 5), MathUtils.randFloat(0.2, 1));
  }

  // A drop is drawn out along the way it flies.
  function showDrop(d, n) {
    const speed = d.velocity.length();
    turn.setFromUnitVectors(FACING, heading.copy(d.velocity).divideScalar(speed || 1));
    matrix.compose(d.at, turn, size.set(d.size, d.size, d.size * (1 + speed * 0.35)));
    drops.setMatrixAt(n, matrix);
  }

  function showStain(n, dt, tableStands) {
    const s = lying[n];
    if (!tableStands && s.onTable) s.lasts = 0;
    s.age += dt;
    const spread = 1 - (1 - Math.min(1, s.age / s.grow)) ** 3;
    const left = MathUtils.clamp(1 - (s.age - s.lasts) / GORE.fades, 0, 1);
    const radius = s.lasts ? s.size * spread * left : 0;
    const run = (s.runs * spread * left) / 2;
    s.at.y -= run;
    matrix.compose(s.at, s.turn, size.set(radius, radius + run, 1));
    s.at.y += run;
    stains.setMatrixAt(n, matrix);
  }

  // Spreading out from the middle, and later drying up toward it.
  function showPool(dt) {
    pooled += dt;
    const spread = 1 - (1 - Math.min(1, pooled / POOL_SPREADS)) ** 2.2;
    const dried = MathUtils.clamp((pooled - GORE.flooded) / (2 * GORE.fades), 0, 1);
    pool.visible = dried < 1;
    pool.material.alphaTest = MathUtils.lerp(1, 0.12, spread * (1 - dried));
  }

  return {
    // `count` drops from `at`, flying along `direction` (a length of 1) at up to `speed`, straying `spread` from it.
    // `marks` is the chance each has of leaving a stain.
    spray(at, direction, { count, speed, spread, size: largest = 0.016, marks = GORE.leavesStain }) {
      for (let n = 0; n < count * effects(); n++) {
        heading.randomDirection().multiplyScalar(spread * Math.random()).add(direction).multiplyScalar(speed * MathUtils.randFloat(0.25, 1));
        drop(at, heading, largest * MathUtils.randFloat(0.35, 1), marks);
      }
    },
    stain,
    // A pool of it on the floor, spreading from x, z.
    flood(x, z) {
      pool.position.set(x, 0.009, z);
      pooled = 0;
      wet = Math.max(wet, GORE.flooded + 2 * GORE.fades);
    },
    // `tableStands`: with the table in the air or on its back, nothing is left lying on it.
    update(dt, tableStands) {
      if (wet <= 0) return;
      wet -= dt;
      drops.count = 0;
      for (const d of flying) {
        if (d.alive) fly(d, dt);
        if (d.alive) showDrop(d, drops.count++);
      }
      for (let n = 0; n < STAINS; n++) showStain(n, dt, tableStands);
      showPool(dt);
      drops.instanceMatrix.needsUpdate = stains.instanceMatrix.needsUpdate = true;
      drops.visible = stains.visible = wet > 0;
    },
  };
}

// Whether a point is under the trapdoor, whose leaves hang lower than the ceiling.
function underTrapdoor({ x, z }) {
  return Math.abs(x - TRAPDOOR.x) < TRAPDOOR.width / 2 && Math.abs(z - TRAPDOOR.z) < TRAPDOOR.depth / 2;
}

// Its alpha map is how soon the blood gets to each point of it, so that `alphaTest` is how far it has spread.
function createPool() {
  const material = new MeshStandardMaterial({
    map: paintDepth(), roughness: 0.07, alphaMap: new CanvasTexture(paintPool()), alphaTest: 1, alphaToCoverage: true,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const pool = new Mesh(new PlaneGeometry(POOL, POOL).rotateX(-Math.PI / 2), material);
  pool.receiveShadow = true;
  pool.visible = false;
  return pool;
}

const paintPool = () => paintOver(192, (u, v) => {
  const ragged = noise(u * 2.5, v * 2.5) * 0.6 + noise(u * 6, v * 6) * 0.35 + noise(u * 14, v * 14) * 0.14;
  const reached = 255 * MathUtils.clamp(1.02 - Math.hypot(u, v) * (0.92 + ragged), 0, 1);
  return [reached, reached, reached];
});

// Darker where it lies thick.
function paintDepth() {
  const texture = new CanvasTexture(paintOver(192, (u, v) => {
    const thin = MathUtils.clamp(Math.hypot(u, v) * 0.9 + noise(u * 4 + 9, v * 4) * 0.7 + noise(u * 11, v * 11 + 9) * 0.3 - 0.5, 0, 1);
    return [MathUtils.lerp(0x38, 0x80, thin), MathUtils.lerp(0x03, 0x0a, thin), MathUtils.lerp(0x05, 0x0e, thin)];
  }));
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

// A square canvas whose every pixel is `colour(u, v)`, both from -1 to 1.
function paintOver(size, colour) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  for (let n = 0; n < size * size; n++) image.data.set([...colour((2 * (n % size)) / size - 1, (2 * Math.floor(n / size)) / size - 1), 255], n * 4);
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function noise(x, y) {
  const [left, top] = [Math.floor(x), Math.floor(y)];
  const [across, down] = [smooth(x - left), smooth(y - top)];
  const row = (n) => MathUtils.lerp(hash(left, n, 3), hash(left + 1, n, 3), across);
  return MathUtils.lerp(row(top), row(top + 1), down);
}

// Hidden until there is something to show, and never culled: it may be anywhere in the room.
function instances(geometry, material, count) {
  const mesh = new InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

// A splat: a blob with a ragged edge, thicker and darker toward it, and flecks thrown clear of it.
function paintStain() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const random = seededRandom(67);
  ctx.translate(size / 2, size / 2);
  const outline = (scale) => {
    ctx.beginPath();
    for (let n = 0; n <= 72; n++) {
      const angle = (n / 72) * Math.PI * 2;
      const ragged = 0.56 + 0.07 * Math.sin(angle * 3 + 1) + 0.06 * Math.sin(angle * 7) + 0.05 * Math.sin(angle * 13 + 2);
      const r = (size / 2) * ragged * scale;
      ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
    }
    ctx.fill();
  };
  ctx.fillStyle = '#4d0508';
  outline(1);
  ctx.fillStyle = '#7c0a0e';
  outline(0.93);
  ctx.fillStyle = '#8d0d11';
  outline(0.7);
  ctx.fillStyle = '#6d080c';
  for (let n = 0; n < 26; n++) {
    const angle = random() * Math.PI * 2;
    const reach = (size / 2) * (0.66 + 0.3 * random());
    const r = size * (0.006 + 0.02 * random());
    ctx.beginPath();
    ctx.ellipse(Math.cos(angle) * reach, Math.sin(angle) * reach, r * (1 + random()), r, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
