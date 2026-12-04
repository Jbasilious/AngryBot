// What is under the dealer: a trapdoor cut through the rug, and below it a cellar with a vat over a fire. It only exists while the
// trapdoor is open. The floor over it has no hole in it, so the cellar and whatever is down there are drawn before the room is,
// and then an invisible lid over the trapdoor that keeps the floor from being drawn on top of them.

import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry,
  InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Points, Quaternion, RepeatWrapping, ShaderMaterial,
  SRGBColorSpace, TorusGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CANDLE } from '../tuning.js';
import { box, rod } from './kit.js';
import { HATCH } from './layout.js';
import { GRAVITY } from './mess.js';
import { createGlow } from './meteor.js';
import { seededRandom } from './random.js';
import { bent, hash, painted, smooth, turned } from './sculpt.js';
import { ease, tween } from './tween.js';

const { x: X, z: Z } = HATCH;
const FLOOR = -6;
const CEILING = -HATCH.thick;
const WALLS = { west: -4.6, east: 4.6, north: Z - 4, south: Z + 4.4 };
// The vat hangs on the lip it pours over, at the top of its east side.
export const VAT = { radius: 1.2, bottom: -4.75, rim: -3.1, full: -3.45, reduced: -4.5 };
const LIP = new Vector3(X + 1.36, VAT.rim - 0.02, Z);
const SPOUT = 0.16; // how far past it the spout reaches
const HOOK = -2.72; // where the chain takes hold of it, from the lip
// What the jar stands on, under the spout.
export const STAND = new Vector3(LIP.x + 0.09, -4.5, Z);

const FIRE = new Vector3(X, FLOOR + 0.5, Z);
const HEARTH = 1.05;
const FIRELIGHT = new Color(1.5, 0.5, 0.13);
const FLAMES = 260;
const DROPS = 150;
const HANGING = 1.5; // radians a leaf of the trapdoor swings down past level
const BEFORE_THE_ROOM = -2;
const between = MathUtils.randFloat;

// `cutRug` is the room's. Returns { group, inside, hatch, vat, drops, update(time, dt) }: nothing in it is to be seen until `group`
// is, and what is put in `inside` is drawn along with it.
export function createCellar(cutRug) {
  const group = new Group();
  const plain = new MeshBasicMaterial({ vertexColors: true, fog: false });
  const iron = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 });
  const hatch = createHatch(cutRug);
  const vat = createVat(iron);
  const fire = createFire();
  const drops = createDrops();
  const walls = new Mesh(shell(), new MeshBasicMaterial({ vertexColors: true, map: stones(), side: BackSide, fog: false }));
  const embers = new Mesh(hearth(), plain);
  const parts = new Group().add(walls, embers, new Mesh(shelf(), plain), new Mesh(posts(), iron), vat.group, vat.chain, vat.stream, drops.mesh, fire);

  group.add(parts, hatch.group, hatch.lid);
  drawFirst(parts);
  drawFirst(hatch.group);
  fire.renderOrder = 1;
  hatch.lid.renderOrder = BEFORE_THE_ROOM + 1;
  group.visible = false;
  return {
    group,
    inside: parts,
    hatch,
    vat,
    drops,
    update(time, dt) {
      if (!group.visible) return;
      const flicker = 1 + 0.07 * Math.sin(time * 11) + 0.05 * Math.sin(time * 27 + 1);
      walls.material.color.setScalar(flicker);
      plain.color.setScalar(flicker);
      fire.material.uniforms.time.value = vat.brew.mesh.material.uniforms.time.value = time;
      drops.update(dt);
    },
  };
}

// Has `object`, and everything in it, drawn before the room.
export function drawFirst(object) {
  object.traverse((part) => { if (part.isGroup) part.renderOrder = BEFORE_THE_ROOM; });
}

// ---------------------------------------------------------------- the trapdoor

function createHatch(cutRug) {
  const { width, depth, thick } = HATCH;
  const corner = (x, z) => ({ x: X + (x * width) / 2, z: Z + (z * depth) / 2 });
  const boards = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  const group = new Group();
  const hinges = [1, -1].map((side) => {
    const hinge = new Group();
    const top = side > 0 ? cutRug(corner(0, -1), corner(1, 1)) : cutRug(corner(-1, -1), corner(0, 1));
    const leaf = new Mesh(mergeGeometries([
      painted(box(width / 2 - 0.006, 0.05, depth - 0.01, (-side * width) / 4, -0.026, 0), '#4c3424'),
      ...[-0.3, 0.3].map((at) => painted(box(width / 2 - 0.06, 0.03, 0.12, (-side * width) / 4, -0.065, at * depth), '#2c1d14')),
      ...[-0.3, 0.3].map((at) => painted(box(width * 0.36, 0.008, 0.045, -side * width * 0.2, -0.084, at * depth), '#15161a')),
    ]), boards);
    hinge.position.set(X + (side * width) / 2, 0, Z);
    top.position.set(-hinge.position.x, 0, -Z);
    top.receiveShadow = leaf.receiveShadow = true;
    hinge.add(top, leaf);
    group.add(hinge);
    return { hinge, side };
  });
  const well = mergeGeometries([
    new PlaneGeometry(width, thick).translate(0, -thick / 2, -depth / 2),
    new PlaneGeometry(width, thick).rotateY(Math.PI).translate(0, -thick / 2, depth / 2),
    ...[1, -1].map((side) => new PlaneGeometry(depth, thick).rotateY((-side * Math.PI) / 2).translate((side * width) / 2, -thick / 2, 0)),
  ]).translate(X, 0, Z);
  group.add(new Mesh(painted(well, '#2a1c14'), boards));

  const lid = new Mesh(new PlaneGeometry(width, depth).rotateX(-Math.PI / 2).translate(X, 0.02, Z), new MeshBasicMaterial({ colorWrite: false }));
  let opened = 0;
  const swing = (to) => {
    opened = to;
    for (const { hinge, side } of hinges) hinge.rotation.z = side * HANGING * to;
  };
  return {
    group,
    lid,
    // Dropped open: the leaves fall, and swing to and fro where they hang.
    open: () => tween({ seconds: 1.3, easing: ease.linear, update: (k) => {
      const t = k / 0.2;
      swing(t < 1 ? t * t : 1 - 0.3 * Math.sin((k - 0.2) * 16) * Math.exp(-(k - 0.2) * 5) * (1 - k));
    } }),
    close() {
      const from = opened;
      return tween({ seconds: CANDLE.closes, easing: ease.inOut, update: (k) => swing(from * (1 - k)) });
    },
  };
}

// ---------------------------------------------------------------- the vat

// Returns { group, chain, stream, brew, tip(angle), spoutAt(point) }. `brew` is what is in it: { mesh, level, wax(k), colour }, filled
// to `level`, which is a height, and more and more like wax. `stream` hangs from the spout, a metre long until it is scaled.
function createVat(iron) {
  const group = new Group();
  const { radius, bottom, rim } = VAT;
  const height = (y) => y - LIP.y;
  const glowing = (colour, p) => {
    const low = smooth(1 - (p.y - height(bottom)) / 0.75);
    colour.set('#2b2725').multiplyScalar(0.75 + 0.5 * hash(Math.round(p.x * 9), Math.round(p.y * 9), Math.round(p.z * 9))).lerp(new Color(2.3, 0.3, 0.03), 0.85 * low * low);
  };
  const outside = [[0.02, bottom], [0.6, bottom], [0.95, bottom + 0.03], [1.12, bottom + 0.14], [1.22, bottom + 0.34], [1.27, bottom + 0.6], [1.28, -3.7], [1.28, rim - 0.12], [1.37, rim - 0.09], [1.37, rim], [radius, rim]];
  const inside = [[radius, rim], [radius, -3.7], [radius - 0.02, bottom + 0.6], [1.12, bottom + 0.32], [0.9, bottom + 0.12], [0.01, bottom + 0.08]];
  const middle = X - LIP.x;
  const pot = mergeGeometries([
    turned(outside.map(([r, y]) => [r, height(y)]), glowing, 56),
    turned(inside.map(([r, y]) => [r, height(y)]), '#1d1512', 56),
    ...Array.from({ length: 22 }, (_, n) => {
      const around = (n / 22) * Math.PI * 2;
      return painted(new CylinderGeometry(0.035, 0.035, 0.05, 8).rotateZ(Math.PI / 2).translate(1.285, height(rim) - 0.24, 0).rotateY(around), '#37322f');
    }),
  ]).translate(middle, 0, 0);
  const spout = new CylinderGeometry(0.1, 0.05, SPOUT + 0.12, 14, 1, true, 0, Math.PI).rotateZ(-Math.PI / 2).rotateX(Math.PI / 2).translate(SPOUT / 2, 0.03, 0);
  const lug = new TorusGeometry(0.09, 0.028, 8, 18).translate(HOOK, 0.05, 0);
  const sided = iron.clone();
  sided.side = DoubleSide;
  group.add(new Mesh(pot, iron), new Mesh(mergeGeometries([spout, lug].map((part) => painted(part, '#3a3532'))), sided));
  group.position.copy(LIP);

  const links = Array.from({ length: 24 }, (_, n) => painted(
    new TorusGeometry(0.05, 0.014, 6, 14).scale(0.75, 1.35, 1).rotateY((n % 2) * (Math.PI / 2)).translate(0, -(n + 0.5) * 0.11, 0), '#34302e',
  ));
  const chain = new Mesh(mergeGeometries(links), iron);
  const long = 24 * 0.11;
  const hook = new Vector3();
  chain.position.set(LIP.x + HOOK * 0.82, CEILING, Z);

  const brew = createBrew();
  group.add(brew.mesh);
  const stream = new Mesh(
    bent(new CylinderGeometry(0.021, 0.011, 1, 12, 24, true).translate(0, -0.5, 0), (p) => p.multiply(new Vector3(1 + 0.12 * Math.sin(p.y * 23), 1, 1 + 0.12 * Math.sin(p.y * 23)))),
    new MeshStandardMaterial({ roughness: 0.2 }),
  );
  stream.visible = false;

  const tip = (angle) => {
    group.rotation.z = -angle;
    hook.set(HOOK, 0.14, 0).applyAxisAngle(new Vector3(0, 0, 1), -angle).add(LIP).sub(chain.position);
    chain.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), hook.clone().normalize());
    chain.scale.y = hook.length() / long;
  };
  tip(0);
  return { group, chain, stream, brew, tip, spoutAt: (at) => group.localToWorld(at.set(SPOUT + 0.04, 0.03, 0)) };
}

// Boiling, and what it boils down to. Its light is the fire round the edge of it and the trapdoor over it.
function createBrew() {
  const colour = new Color();
  const material = new ShaderMaterial({
    uniforms: { time: { value: 0 }, wax: { value: 0 }, colour: { value: colour }, boil: { value: 1 } },
    vertexShader: `
      varying vec2 vAt;
      varying vec3 vEye;
      void main() {
        vAt = position.xz;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vEye = cameraPosition - world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform float time;
      uniform float wax;
      uniform float boil;
      uniform vec3 colour;
      varying vec2 vAt;
      varying vec3 vEye;
      float rand(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float swirl(vec2 p) {
        p += 0.35 * vec2(sin(p.y * 2.3 + time * 0.9), cos(p.x * 2.1 - time * 0.7));
        p += 0.2 * vec2(sin(p.y * 5.1 - time * 1.3), cos(p.x * 4.7 + time * 1.1));
        return sin(p.x * 3.1) * cos(p.y * 3.3);
      }
      // Domes that swell in cells of their own, and burst.
      float bubbles(vec2 p, float cells, float rate) {
        vec2 cell = floor(p * cells);
        float high = 0.0;
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
          vec2 c = cell + vec2(float(i), float(j));
          float n = rand(c);
          float age = time * rate * (0.6 + 0.8 * n) + 7.0 * n;
          vec2 at = c + 0.5 + 0.35 * (vec2(rand(c + floor(age)), rand(c - floor(age))) - 0.5) * 2.0;
          float size = (0.2 + 0.4 * rand(c + 3.0 + floor(age))) * sqrt(fract(age)) * step(0.25, n);
          float d = length(p * cells - at) / max(size, 0.001);
          high = max(high, size * sqrt(max(0.0, 1.0 - d * d)));
        }
        return high / cells;
      }
      float height(vec2 p) {
        return 0.03 * swirl(p) + boil * (bubbles(p, 4.0, 1.5) + bubbles(p + 3.7, 9.0, 2.6));
      }
      void main() {
        float h = height(vAt);
        float e = 0.012;
        vec3 n = normalize(vec3(h - height(vAt + vec2(e, 0.0)), e, h - height(vAt + vec2(0.0, e))));
        vec3 eye = normalize(vEye);
        float edge = length(vAt) / ${VAT.radius.toFixed(2)};
        float streaks = smoothstep(-0.5, 0.8, swirl(vAt * 1.7 + 4.0));
        vec3 broth = mix(vec3(0.11, 0.022, 0.008), vec3(0.4, 0.13, 0.035), streaks);
        vec3 melt = colour * mix(0.75, 1.0, streaks);
        vec3 base = mix(broth, melt, smoothstep(0.0, 1.0, wax * 1.4 - 0.4 * streaks));
        vec3 light = vec3(0.62, 0.5, 0.4) * max(0.0, n.y) + vec3(1.2, 0.36, 0.07) * (0.35 + smoothstep(0.55, 1.0, edge));
        float shine = pow(max(0.0, dot(reflect(-normalize(vec3(0.25, 1.0, -0.2)), n), eye)), 60.0);
        float glint = pow(1.0 - max(0.0, dot(n, eye)), 4.0);
        gl_FragColor = vec4(base * light + vec3(1.0, 0.82, 0.6) * shine * 0.9 + vec3(1.0, 0.35, 0.08) * glint * 0.35, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(new CircleGeometry(VAT.radius, 56).rotateX(-Math.PI / 2), material);
  return {
    mesh,
    colour,
    set level(y) {
      mesh.position.set(X - LIP.x, y - LIP.y, 0);
      mesh.scale.setScalar(MathUtils.lerp(0.93, 1, smooth((y - VAT.bottom - 0.25) / 0.4)));
    },
    wax(k) {
      material.uniforms.wax.value = k;
    },
  };
}

// What splashes out of it. `splash(at, count, speed, across)` throws drops up out of a ring that wide there.
function createDrops() {
  const mesh = new InstancedMesh(new IcosahedronGeometry(1, 1), new MeshStandardMaterial({ roughness: 0.15 }), DROPS);
  const drops = Array.from({ length: DROPS }, () => ({ at: new Vector3(), velocity: new Vector3(), size: 0 }));
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const size = new Vector3();
  const along = new Vector3();
  const up = new Vector3(0, 1, 0);
  let next = 0;
  mesh.frustumCulled = false;
  return {
    mesh,
    splash(at, count, speed, across = 0.5) {
      for (let n = 0; n < count; n++) {
        const drop = drops[next];
        next = (next + 1) % DROPS;
        const around = between(0, Math.PI * 2);
        const out = across * between(0.5, 1);
        drop.at.set(at.x + Math.cos(around) * out, at.y, at.z + Math.sin(around) * out);
        drop.velocity.set(Math.cos(around) * between(0, 0.35), between(0.35, 1), Math.sin(around) * between(0, 0.35)).multiplyScalar(speed);
        drop.size = between(0.15, 1) ** 2 * 0.075 + 0.008;
      }
    },
    update(dt) {
      drops.forEach((drop, n) => {
        if (drop.size) {
          drop.velocity.y -= GRAVITY * dt;
          drop.at.addScaledVector(drop.velocity, dt);
          if (drop.at.y < (Math.hypot(drop.at.x - X, drop.at.z - Z) < VAT.radius ? VAT.full - 0.1 : FLOOR)) drop.size = 0;
        }
        const long = 1 + 0.16 * drop.velocity.length();
        turn.setFromUnitVectors(up, along.copy(drop.velocity).normalize());
        mesh.setMatrixAt(n, matrix.compose(drop.at, turn, size.set(1 / Math.sqrt(long), long, 1 / Math.sqrt(long)).multiplyScalar(drop.size)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- the fire

// Flames licking out from under the vat and up its sides, and sparks, all of them moved by the GPU.
function createFire() {
  const random = seededRandom(61);
  const geometry = new BufferGeometry();
  const at = new Float32Array(FLAMES * 3);
  const seed = new Float32Array(FLAMES * 4);
  for (let n = 0; n < FLAMES; n++) {
    const around = random() * Math.PI * 2;
    const out = HEARTH * Math.sqrt(random());
    at.set([X + Math.cos(around) * out, FLOOR + 0.28, Z + Math.sin(around) * out], n * 3);
    seed.set([random(), random(), random(), random()], n * 4);
  }
  geometry.setAttribute('position', new BufferAttribute(at, 3));
  geometry.setAttribute('seed', new BufferAttribute(seed, 4));
  const material = new ShaderMaterial({
    uniforms: { time: { value: 0 }, scale: { value: 800 }, map: { value: createGlow().material.map } },
    vertexShader: `
      attribute vec4 seed;
      uniform float time;
      uniform float scale;
      varying vec3 vColour;
      void main() {
        float age = fract(time * (1.0 + 0.8 * seed.x) + seed.y);
        float spark = step(0.86, seed.z);
        vec2 out2 = position.xz - vec2(${X.toFixed(2)}, ${Z.toFixed(2)});
        float lick = smoothstep(0.5, 1.0, length(out2));
        vec3 p = position;
        p.y += age * mix(0.55 + 0.6 * seed.w + 1.2 * lick, 3.4, spark);
        p.xz += out2 * 0.55 * smoothstep(0.1, 0.7, age) * lick;
        p.xz += 0.06 * vec2(sin(time * 7.0 + 40.0 * seed.x), cos(time * 6.0 + 40.0 * seed.w)) * age * (1.0 + 3.0 * spark);
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = mix((0.95 - 0.6 * age) * (0.6 + 0.6 * seed.w), 0.04, spark) * scale / -view.z;
        vColour = mix(mix(vec3(1.5, 0.75, 0.22), vec3(1.0, 0.17, 0.015), smoothstep(0.0, 0.6, age)) * (1.0 - age) * smoothstep(0.0, 0.12, age), vec3(6.0, 2.2, 0.4) * (1.0 - age), spark);
      }`,
    fragmentShader: `
      uniform sampler2D map;
      varying vec3 vColour;
      void main() {
        vec2 at = gl_PointCoord - 0.5;
        at.x *= mix(1.3, 3.4, smoothstep(0.35, -0.5, at.y));
        gl_FragColor = vec4(vColour * texture2D(map, clamp(at + 0.5, 0.0, 1.0)).a, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const fire = new Points(geometry, material);
  const drawing = new Vector2();
  fire.frustumCulled = false;
  fire.onBeforeRender = (renderer, scene, camera) => {
    material.uniforms.scale.value = renderer.getDrawingBufferSize(drawing).y * 0.5 * camera.projectionMatrix.elements[5];
  };
  return fire;
}

// How brightly the fire lights a point that faces it.
function firelit(p, colour) {
  const away = p.distanceTo(FIRE);
  return colour.multiply(FIRELIGHT).multiplyScalar(0.045 + 0.65 / (0.6 + 0.55 * away * away));
}

function hearth() {
  const random = seededRandom(62);
  const coals = Array.from({ length: 70 }, () => {
    const around = random() * Math.PI * 2;
    const out = HEARTH * Math.sqrt(random());
    const coal = bent(new IcosahedronGeometry(0.09 + 0.08 * random(), 1), (p) => p.multiplyScalar(1 - 0.35 * hash(p.x, p.y, p.z)));
    const heat = random() ** 1.5;
    return painted(coal, (colour, p) => colour.set('#160c08').lerp(new Color(4, 0.75, 0.06), heat * smooth(0.9 - p.y * 6))).translate(X + Math.cos(around) * out, FLOOR + 0.06 + 0.16 * (1 - out), Z + Math.sin(around) * out);
  });
  const logs = Array.from({ length: 7 }, (_, n) => {
    const around = (n / 7) * Math.PI * 2 + 0.3;
    const log = new CylinderGeometry(0.1, 0.12, 1.15, 9, 4).toNonIndexed().rotateZ(1.2).translate(0.62, 0.26, 0).rotateY(around).translate(X, FLOOR, Z);
    return painted(log, (colour, p) => colour.set('#2a170d').lerp(new Color(3.4, 0.6, 0.05), smooth(1 - Math.hypot(p.x - X, p.z - Z) / 0.75)));
  });
  const ring = Array.from({ length: 18 }, (_, n) => {
    const stone = bent(new IcosahedronGeometry(0.2, 2), (p) => p.multiplyScalar(1 - 0.25 * hash(Math.round(p.x * 12), Math.round(p.y * 12), n)).setY(p.y * 0.8));
    return painted(stone.rotateY(n).translate(HEARTH + 0.3, 0.1, 0).rotateY((n / 18) * Math.PI * 2).translate(X, FLOOR, Z), (colour, p) => firelit(p, colour.set('#4b4039')));
  });
  return mergeGeometries([...coals, ...logs, ...ring]);
}

// ---------------------------------------------------------------- the cellar

// Its walls, floor and ceiling, seen from inside, with the trapdoor's hole in the last.
function shell() {
  const { west, east, north, south } = WALLS;
  const tall = CEILING - FLOOR;
  const wide = east - west;
  const deep = south - north;
  const across = (west + east) / 2;
  const along = (north + south) / 2;
  const middle = (CEILING + FLOOR) / 2;
  const { width, depth } = HATCH;
  const slab = (x0, x1, z0, z1) => new PlaneGeometry(x1 - x0, z1 - z0, 8, 8).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, CEILING, (z0 + z1) / 2);
  const sides = [
    new PlaneGeometry(wide, tall, 24, 14).rotateY(Math.PI).translate(across, middle, north),
    new PlaneGeometry(wide, tall, 24, 14).translate(across, middle, south),
    new PlaneGeometry(deep, tall, 24, 14).rotateY(-Math.PI / 2).translate(west, middle, along),
    new PlaneGeometry(deep, tall, 24, 14).rotateY(Math.PI / 2).translate(east, middle, along),
    new PlaneGeometry(wide, deep, 30, 30).rotateX(Math.PI / 2).translate(across, FLOOR, along),
    slab(west, X - width / 2, north, south),
    slab(X + width / 2, east, north, south),
    slab(X - width / 2, X + width / 2, north, Z - depth / 2),
    slab(X - width / 2, X + width / 2, Z + depth / 2, south),
  ];
  const uvs = sides.map((side) => {
    const { position, normal } = side.attributes;
    return Array.from({ length: position.count }, (_, i) => {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      if (Math.abs(normal.getY(i)) > 0.5) return [x / 2.4, z / 2.4];
      return [(Math.abs(normal.getX(i)) > 0.5 ? z : x) / 2.4, y / 2.4];
    }).flat();
  });
  const walls = painted(mergeGeometries(sides), (colour, p) => firelit(p, colour.set('#a08a78')));
  walls.setAttribute('uv', new BufferAttribute(new Float32Array(uvs.flat()), 2));
  return walls;
}

// Rough blocks, none of them quite the same colour, and the dark between them.
function stones() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const random = seededRandom(63);
  ctx.fillStyle = '#241d19';
  ctx.fillRect(0, 0, size, size);
  const rows = 6;
  const high = size / rows;
  for (let row = 0; row < rows; row++) {
    const wide = size / (row % 2 ? 4 : 3);
    for (let x = row % 2 ? -wide / 2 : 0, n = 0; x < size; x += wide, n++) {
      const tone = 130 + 80 * hash(n % (row % 2 ? 4 : 3), row, 1);
      ctx.fillStyle = `rgb(${tone},${tone * 0.95},${tone * 0.9})`;
      ctx.beginPath();
      ctx.roundRect(x + 4, row * high + 4, wide - 8, high - 8, 10);
      ctx.fill();
    }
  }
  for (let n = 0; n < 2600; n++) {
    ctx.fillStyle = random() < 0.6 ? 'rgba(20,14,10,0.14)' : 'rgba(255,240,220,0.08)';
    const r = 1 + random() * 5;
    ctx.fillRect(random() * size, random() * size, r, r * 0.7);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

// What the vat tips on, and what the jar stands on.
function posts() {
  const stand = [[0.3, FLOOR], [0.3, FLOOR + 0.12], [0.2, FLOOR + 0.2], [0.17, STAND.y - 0.14], [0.24, STAND.y - 0.06], [0.24, STAND.y], [0.001, STAND.y]];
  return mergeGeometries([
    box(0.2, LIP.y - FLOOR + 0.2, 0.2, LIP.x, (LIP.y + FLOOR) / 2, Z - 0.9),
    box(0.6, 0.12, 0.6, LIP.x, FLOOR + 0.06, Z - 0.9),
    rod(new Vector3(LIP.x, LIP.y - 0.06, Z - 1.1), new Vector3(LIP.x, LIP.y - 0.06, Z + 0.28), 0.055, 12),
  ].map((part) => painted(part, '#3b3431')).concat(turned(stand, '#4a4038', 24).translate(STAND.x, 0, STAND.z)));
}

// The dealers before this one, along the north wall.
function shelf() {
  const parts = [[box(5, 0.07, 0.42, X, -3.6, WALLS.north + 0.21), '#3a2618']];
  for (const x of [-2.1, 0, 2.1]) parts.push([box(0.07, 0.4, 0.3, X + x, -3.82, WALLS.north + 0.15), '#2b1b11']);
  const coats = ['#e9dcc0', '#b08a68', '#d9c096', '#8f8b88', '#efe6d0'];
  for (let n = 0; n < 13; n++) {
    const jar = new CylinderGeometry(0.095, 0.095, 0.17, 16).translate(X - 2.2 + n * 0.36 + 0.05 * hash(n, 1, 1), -3.48, WALLS.north + 0.22);
    parts.push([jar, coats[n % coats.length]]);
  }
  return mergeGeometries(parts.map(([part, colour]) => painted(part, (shade, p) => firelit(p, shade.set(colour)))));
}
