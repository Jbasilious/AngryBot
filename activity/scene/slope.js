// What is outside: the mountain the bar stands at the bottom of, by moonlight, with a piste down it that ends in a jump right in
// front of the window. It only exists while somebody is on it, and looks like something only from there.

import {
  BackSide, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute, Group, InstancedMesh, MathUtils, Matrix4,
  Mesh, MeshBasicMaterial, Path, PlaneGeometry, Points, PointsMaterial, Quaternion, RepeatWrapping, Shape, ShapeGeometry, SphereGeometry,
  SRGBColorSpace, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MISSILE } from '../tuning.js';
import { box } from './kit.js';
import { ROOM } from './layout.js';
import { softSpot } from './paint.js';
import { seededRandom } from './random.js';
import { bent, hash, painted, smooth } from './sculpt.js';
import { WINDOW } from './windows.js';

const NIGHT = new Color('#2c4272');
const ZENITH = new Color('#060b1d');
const LONG = 190;
const WIDE = 90;
const PISTE = 5; // half as wide as it is
const STEEP = 0.4;
const LIP = 10; // metres from the window to the end of the jump
const UNDER_HIM = 0.585 * MISSILE.size + 0.02; // from his middle down to the snow
const FRONT = ROOM.south + 0.15;
const BAR = { west: ROOM.west - 0.6, east: ROOM.east + 0.6, eaves: 3.9, ridge: 6.6 };

// How high over the floor of the bar somebody skiing down to it has their middle, `away` metres from the window.
export function heightAt(away) {
  const up = Math.max(0, away - LIP);
  return MISSILE.height + (STEEP * up * up) / (up + 9);
}

// And how steeply they are going down, in radians.
export function pitchAt(away) {
  return Math.atan((heightAt(away + 0.5) - heightAt(away - 0.5)) / 1);
}

// Returns { group, skyAt(eye), smash(), mend() }: the group to be shown and hidden, its sky to be kept round the camera, and
// the window in the front of the bar, broken and whole.
export function createSlope() {
  const faded = (options) => {
    const material = new MeshBasicMaterial({ fog: false, ...options });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.night = { value: NIGHT };
      shader.fragmentShader = `uniform vec3 night;\n${shader.fragmentShader}`
        .replace('#include <tonemapping_fragment>', `gl_FragColor.rgb = mix(gl_FragColor.rgb, night, smoothstep(16.0, 56.0, 1.0 / gl_FragCoord.w));
          #include <tonemapping_fragment>`);
    };
    return material;
  };
  const plain = faded({ vertexColors: true });
  const sky = createSky();
  const bars = new Mesh(mergeGeometries(glazing().map((part) => painted(part, '#1d130d'))), plain);
  const group = new Group().add(
    sky,
    new Mesh(snow(), faded({ vertexColors: true, map: tiled(256, 256, paintPiste) })),
    pines(plain),
    gates(plain),
    new Mesh(front(), faded({ map: tiled(1024, 512, paintFront) })),
    new Mesh(roof(), plain),
    bars,
  );
  group.visible = false;
  return {
    group,
    skyAt: (eye) => sky.position.copy(eye),
    smash: () => { bars.visible = false; },
    mend: () => { bars.visible = true; },
  };
}

// ---------------------------------------------------------------- the mountain

function groundAt(x, away) {
  const lip = smooth((away - LIP + 2.5) / 2.5);
  const piste = MathUtils.lerp(0.1, heightAt(Math.max(away, LIP)) - UNDER_HIM, lip);
  const off = Math.max(0, Math.abs(x) - PISTE);
  const lumps = Math.sin(x * 0.35 + away * 0.11) * Math.sin(away * 0.17 + 1) + 0.4 * Math.sin(x * 0.9 + away * 0.5);
  const beside = heightAt(away) - MISSILE.height;
  return MathUtils.lerp(piste, beside + 0.8, smooth(off / 3)) + off * 0.11 + Math.min(1, off / 4) * lumps * 0.7;
}

function snow() {
  const geometry = bent(new PlaneGeometry(WIDE, LONG, 60, 190).rotateX(-Math.PI / 2).translate(0, 0, LONG / 2), (p) => {
    p.y = groundAt(p.x, p.z);
  });
  const { position, normal } = geometry.attributes;
  const uvs = new Float32BufferAttribute(position.count * 2, 2);
  for (let i = 0; i < position.count; i++) uvs.setXY(i, position.getX(i) / 5, position.getZ(i) / 14);
  const moon = new Vector3(-0.5, 0.62, 0.3).normalize();
  let vertex = 0;
  painted(geometry, (colour, p) => {
    const lit = Math.max(0, new Vector3().fromBufferAttribute(normal, vertex++).dot(moon));
    const lamplit = Math.exp(-((p.x - WINDOW.x) ** 2 / 5 + (p.z - 2) ** 2 / 14));
    colour.set('#5b74ad').lerp(new Color('#c3d2f2'), lit ** 2).lerp(new Color('#ffc98a'), 0.75 * lamplit);
  });
  geometry.setAttribute('uv', uvs);
  return geometry.translate(0, 0, FRONT);
}

// Snow on every tier, and the dark under it.
function pines(material) {
  const tiers = Array.from({ length: 5 }, (_, n) => new ConeGeometry(0.27 * (1 - 0.17 * n), 0.34, 9, 2, true).translate(0, 0.24 + 0.16 * n, 0));
  const tree = mergeGeometries([
    ...tiers.map((tier, n) => painted(bent(tier, (p) => p.multiply(new Vector3(1, 1, 1).setY(1 - 0.08 * hash(p.x, n, p.z)))), (colour, p) => {
      const up = (p.y - 0.07 - 0.16 * n) / 0.34;
      colour.set('#0b1c22').lerp(new Color('#a9bde6'), smooth((up - 0.15) / 0.5) * (p.x < 0.05 ? 1 : 0.45));
    })),
    painted(new CylinderGeometry(0.025, 0.035, 0.12, 6).translate(0, 0.04, 0), '#0d0b10'),
  ]);
  const random = seededRandom(91);
  const count = 420;
  const mesh = new InstancedMesh(tree, material, count);
  const matrix = new Matrix4();
  const turn = new Quaternion();
  for (let n = 0; n < count; n++) {
    const side = random() < 0.5 ? -1 : 1;
    const away = 8 + random() * (LONG - 10);
    const x = side * (PISTE + 1.6 + (random() ** 1.7) * 34 + (away < 20 ? 5 : 0));
    const tall = 3.5 + random() * 5.5;
    turn.setFromAxisAngle(new Vector3(0, 1, 0), random() * Math.PI * 2);
    matrix.compose(new Vector3(x, groundAt(x, away) - 0.3, FRONT + away), turn, new Vector3(tall * 0.9, tall, tall * 0.9));
    mesh.setMatrixAt(n, matrix);
  }
  mesh.frustumCulled = false;
  return mesh;
}

// Down either side of the piste, red and blue by turns.
function gates(material) {
  const parts = [];
  for (let away = LIP + 6, n = 0; away < LONG - 10; away += 9, n++) {
    for (const x of [-3.4, 3.4]) {
      const colour = n % 2 ? '#e0262e' : '#2f5cff';
      const at = groundAt(x, away);
      parts.push(painted(new CylinderGeometry(0.02, 0.02, 1.9, 6).translate(x, at + 0.95, FRONT + away), colour));
      parts.push(painted(box(0.75, 0.45, 0.01, x * 1.11, at + 1.5, FRONT + away), colour));
    }
  }
  return new Mesh(mergeGeometries(parts), material);
}

function createSky() {
  const dome = new Mesh(
    painted(new SphereGeometry(52, 24, 24), (colour, p) => colour.copy(NIGHT).lerp(ZENITH, smooth(p.y / 30))),
    new MeshBasicMaterial({ vertexColors: true, side: BackSide, depthWrite: false, fog: false }),
  );
  const random = seededRandom(92);
  const stars = new BufferGeometry();
  const places = Array.from({ length: 420 }, () => new Vector3().setFromSphericalCoords(51, Math.acos(0.08 + 0.92 * random()), random() * Math.PI * 2));
  stars.setFromPoints(places);
  dome.add(new Points(stars, new PointsMaterial({ color: '#dfe8ff', size: 2, sizeAttenuation: false, depthWrite: false, fog: false })));
  const moon = new Mesh(new SphereGeometry(2.6, 24, 16), new MeshBasicMaterial({ color: '#fbf4dc', fog: false, depthWrite: false }));
  moon.position.set(-21, 24, -38);
  dome.add(moon);
  dome.renderOrder = -3;
  for (const child of dome.children) child.renderOrder = -2;
  return dome;
}

// ---------------------------------------------------------------- the bar, from the front

function front() {
  const { west, east, eaves } = BAR;
  const wall = new Shape().moveTo(west, -1).lineTo(east, -1).lineTo(east, eaves).lineTo(west, eaves).closePath();
  const { x, bottom, top, width } = WINDOW;
  wall.holes.push(new Path().moveTo(x - width / 2, bottom).lineTo(x - width / 2, top).lineTo(x + width / 2, top).lineTo(x + width / 2, bottom).closePath());
  const geometry = new ShapeGeometry(wall);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, (position.getX(i) - west) / (east - west), position.getY(i) / eaves);
  return geometry.translate(0, 0, FRONT);
}

// Pitched, with its gable to the mountain and a thick night's snow on it.
function roof() {
  const { west, east, eaves, ridge } = BAR;
  const middle = (west + east) / 2;
  const back = ROOM.north - 0.6;
  const out = FRONT + 0.7;
  const gable = new ShapeGeometry(new Shape().moveTo(west, eaves).lineTo(east, eaves).lineTo(middle, ridge).closePath()).translate(0, 0, FRONT);
  const slab = (side) => {
    const eave = side < 0 ? west - 0.5 : east + 0.5;
    const long = Math.hypot(eave - middle, ridge - eaves + 0.3);
    return box(long, 0.45, out - back, 0, 0.2, (out + back) / 2)
      .rotateZ(-side * Math.atan2(ridge - eaves + 0.3, Math.abs(eave - middle)))
      .translate((eave + middle) / 2, (eaves - 0.3 + ridge) / 2, 0);
  };
  return mergeGeometries([
    painted(gable, '#20150f'),
    ...[-1, 1].map((side) => painted(slab(side), side < 0 ? '#b9c9ee' : '#7f95c8')),
  ].map((part) => part.toNonIndexed()));
}

function glazing() {
  const { x, bottom, top, width } = WINDOW;
  const middle = (bottom + top) / 2;
  const tall = top - bottom;
  return [
    box(0.04, tall, 0.04, x, middle, FRONT),
    ...[1, 2].map((n) => box(width, 0.04, 0.04, x, bottom + (tall * n) / 3, FRONT)),
    ...[-1, 1].map((side) => box(0.1, tall + 0.2, 0.08, x + (side * (width + 0.1)) / 2, middle, FRONT)),
    ...[bottom - 0.05, top + 0.05].map((y) => box(width + 0.2, 0.1, 0.12, x, y, FRONT)),
  ];
}

// ---------------------------------------------------------------- paint

function tiled(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

// Combed by the piste basher, and skied on since. Drawn out along the way down, as it looks at that speed.
function paintPiste(ctx, width, height) {
  const random = seededRandom(93);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  for (let x = 0; x < width; x += 4) {
    ctx.fillStyle = `rgba(70,95,150,${0.1 + 0.1 * random()})`;
    ctx.fillRect(x, 0, 2, height);
  }
  for (let n = 0; n < 130; n++) {
    const x = random() * width;
    const y = random() * height;
    const long = 20 + random() * 60;
    ctx.fillStyle = random() < 0.6 ? 'rgba(62,84,140,0.2)' : 'rgba(255,255,255,0.5)';
    for (const dy of [0, -height]) ctx.fillRect(x, y + dy, 1 + random() * 4, long);
  }
}

// Logs, the other windows with the lights on, and the name of the place over the one that matters.
function paintFront(ctx, width, height) {
  const random = seededRandom(94);
  const { west, east, eaves } = BAR;
  const across = (x) => ((x - west) / (east - west)) * width;
  const up = (y) => height * (1 - y / eaves);
  const log = height / 14;
  for (let y = 0; y < height; y += log) {
    const round = ctx.createLinearGradient(0, y, 0, y + log);
    const tone = 0.8 + 0.4 * random();
    round.addColorStop(0, `rgb(${92 * tone},${62 * tone},${42 * tone})`);
    round.addColorStop(0.5, `rgb(${62 * tone},${40 * tone},${27 * tone})`);
    round.addColorStop(1, '#100a07');
    ctx.fillStyle = round;
    ctx.fillRect(0, y, width, log + 1);
  }
  for (const x of [-6.05, -4.25]) {
    const [left, top, w, h] = [across(x - 0.55), up(2.6), across(x + 0.55) - across(x - 0.55), up(1.1) - up(2.6)];
    softSpot(ctx, left + w / 2, top + h / 2, w * 1.6, 'rgba(255,170,80,0.45)', 'rgba(255,170,80,0)');
    ctx.fillStyle = '#ffbe6b';
    ctx.fillRect(left, top, w, h);
    ctx.fillStyle = '#24160d';
    ctx.fillRect(left + w / 2 - 2, top, 4, h);
    for (const n of [1, 2]) ctx.fillRect(left, top + (h * n) / 3 - 2, w, 4);
  }
  softSpot(ctx, across(WINDOW.x), up(1.9), across(2.2) - across(0), 'rgba(255,180,90,0.6)', 'rgba(255,170,80,0)');
  ctx.font = `900 ${height * 0.15}px Impact, "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ff2a4a';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#ffd0d6';
  for (let n = 0; n < 3; n++) ctx.fillText('HORSE BAR', across(WINDOW.x), up(3.2));
}
