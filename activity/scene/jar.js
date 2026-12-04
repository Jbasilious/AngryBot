// A scented candle: a glass jar with a label on it, a wick, and whatever wax has been poured in. The match it is lit with, too.

import {
  AdditiveBlending, CanvasTexture, Color, CylinderGeometry, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry,
  SRGBColorSpace, SphereGeometry, Vector2,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createGlow } from './meteor.js';
import { softSpot } from './paint.js';
import { painted, smooth } from './sculpt.js';

export const JAR = { radius: 0.095, height: 0.2, wax: 0.15, wick: 0.2 }; // the last two are how high it is filled, and the wick's tip
const BASE = 0.014;
const INSIDE = JAR.radius - 0.009;
const WARM = new Color('#ff7a1c');
const MATCH = 0.24;

// Standing on the origin. `userData.wax` is the colour of it, `userData.fill(k)` has that much of it in there, 0 to 1,
// `userData.light(k)` has it burning that high, and `userData.flicker(time)` is for every frame while it does.
export function createJar() {
  const jar = new Group();
  const wax = new MeshStandardMaterial({ roughness: 0.4, emissive: WARM, emissiveIntensity: 0 });
  const poured = new Mesh(new CylinderGeometry(INSIDE, INSIDE, 1, 32).translate(0, 0.5, 0), wax);
  const wick = new Mesh(new CylinderGeometry(0.004, 0.004, JAR.wick - BASE, 6).translate(0, (JAR.wick + BASE) / 2, 0), new MeshStandardMaterial({ color: '#1b1613', roughness: 1 }));
  const glass = new Mesh(shell(), new MeshStandardMaterial({ color: '#e8f0ee', roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }));
  const label = new Mesh(
    new CylinderGeometry(JAR.radius + 0.001, JAR.radius + 0.001, 0.1, 24, 1, true, -1.15, 2.3).translate(0, 0.082, 0),
    new MeshStandardMaterial({ map: printed(), roughness: 0.75 }),
  );
  const flame = createFlame(0.085);
  const halo = createGlow();
  const pool = new Mesh(new PlaneGeometry(1.3, 1.3).rotateX(-Math.PI / 2).translate(0, 0.002, 0), new MeshBasicMaterial({
    map: lightPool(), color: '#ff8a32', transparent: true, blending: AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false,
  }));
  let burning = 0;

  poured.position.y = BASE;
  flame.position.y = JAR.wick - 0.004;
  halo.position.y = JAR.wick + 0.04;
  halo.material.depthTest = true;
  glass.renderOrder = 2;
  for (const part of [poured, label]) part.castShadow = part.receiveShadow = true;
  jar.add(poured, wick, label, glass, flame, halo, pool);
  jar.userData = {
    wax: wax.color,
    fill(k) {
      poured.visible = k > 0;
      poured.scale.y = Math.max(0.001, k * (JAR.wax - BASE));
    },
    light(k) {
      burning = k;
      flame.visible = halo.visible = pool.visible = k > 0;
      wax.emissiveIntensity = 0.42 * k;
    },
    flicker(time) {
      if (!burning) return;
      const draught = 0.5 * Math.sin(time * 9.1) + 0.3 * Math.sin(time * 23.7 + 1) + 0.2 * Math.sin(time * 41.3);
      flame.scale.set(burning * (1 - 0.06 * draught), burning * (1 + 0.13 * draught), burning * (1 - 0.06 * draught));
      flame.rotation.set(0.07 * Math.sin(time * 5.3), 0, 0.09 * Math.sin(time * 3.9 + 2));
      halo.scale.setScalar(0.52 + 0.04 * draught);
      halo.material.opacity = burning * (0.2 + 0.03 * draught);
      pool.material.opacity = burning * (0.3 + 0.05 * draught);
    },
  };
  jar.userData.fill(0);
  jar.userData.light(0);
  return jar;
}

// Held by its end at the origin, its head up +Y. `userData.burn(k)` has it alight that high.
export function createMatch() {
  const stick = mergeGeometries([
    painted(new CylinderGeometry(0.006, 0.006, MATCH, 6).translate(0, MATCH / 2, 0), '#d8b583'),
    painted(new SphereGeometry(0.012, 10, 8).scale(1, 1.4, 1).translate(0, MATCH, 0), '#a3231c'),
  ]);
  const flame = createFlame(0.07);
  const match = new Group().add(new Mesh(stick, new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })), flame);
  flame.position.y = MATCH - 0.005;
  match.userData.burn = (k) => {
    flame.visible = k > 0;
    flame.scale.setScalar(Math.max(0.001, k));
  };
  match.userData.burn(0);
  return match;
}

// Blue round the wick, white in the middle and orange at the tip; brighter than white, so that it glows with the room dimmed.
function createFlame(tall) {
  const outline = [[0, 0], [0.16, 0.06], [0.25, 0.2], [0.27, 0.33], [0.21, 0.52], [0.12, 0.74], [0.04, 0.93], [0, 1]];
  const shape = new LatheGeometry(outline.map(([x, y]) => new Vector2(x * tall, y * tall)), 14);
  painted(shape, (colour, p) => {
    const up = p.y / tall;
    colour.setRGB(0.5, 0.75, 2.4).lerp(new Color(4.2, 2.9, 1.1), smooth(up / 0.25)).lerp(new Color(3.4, 1, 0.08), smooth((up - 0.45) / 0.5));
  });
  return new Mesh(shape, new MeshBasicMaterial({ vertexColors: true, fog: false }));
}

function shell() {
  const { radius, height } = JAR;
  return new LatheGeometry([
    [0, 0], [radius - 0.008, 0], [radius, 0.008], [radius, height - 0.004], [radius - 0.004, height], [INSIDE, height - 0.004], [INSIDE, BASE], [0, BASE],
  ].map(([x, y]) => new Vector2(x, y)), 36);
}

function printed() {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [512, 232];
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#efe6d0';
  ctx.fillRect(0, 0, 512, 232);
  ctx.strokeStyle = ctx.fillStyle = '#241a14';
  ctx.lineWidth = 5;
  ctx.strokeRect(14, 14, 484, 204);
  ctx.textAlign = 'center';
  ctx.font = '700 92px Georgia, serif';
  ctx.fillText('DEALER', 256, 118, 440);
  ctx.fillRect(150, 138, 212, 3);
  ctx.font = 'italic 38px Georgia, serif';
  ctx.fillText('hand-poured', 256, 186);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function lightPool() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  softSpot(canvas.getContext('2d'), 64, 64, 64, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  return new CanvasTexture(canvas);
}
