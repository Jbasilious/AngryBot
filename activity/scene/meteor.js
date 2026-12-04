// A meteor, the fire it goes up in, and the burn it leaves on the floor.

import {
  AdditiveBlending, CanvasTexture, Color, Group, IcosahedronGeometry, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, Sprite, SpriteMaterial,
  SRGBColorSpace, Vector3,
} from 'three';
import { METEOR } from '../tuning.js';
import { seededRandom } from './random.js';
import { bent, painted, smooth } from './sculpt.js';
import { ease, tween } from './tween.js';
import { wake } from './weapons.js';

const BASALT = new Color('#1d1513');
// Brighter than white, so that they still glow with the room dimmed.
const LAVA = new Color(5, 1.1, 0.12);
const WHITE_HOT = new Color(6, 4.2, 1.8);
const FLAME = new Color(1.5, 0.2, 0.015);
const between = MathUtils.randFloat;

// ---------------------------------------------------------------- the meteor

// Flying along +Z with its flames behind it. `userData.burn()` makes them flicker, once a frame.
export function createMeteor() {
  const lumps = (p) => 0.1 * Math.sin(p.x * 6 + 1) * Math.sin(p.y * 5 + 2) + 0.07 * Math.sin(p.z * 9 + p.x * 7) + 0.04 * Math.sin(p.y * 17 + p.z * 13);
  const cracks = (p) => Math.sin(p.x * 8 + 2 * Math.sin(p.y * 6)) + 0.8 * Math.sin(p.y * 9 + 2 * Math.sin(p.z * 5 + 1));
  const shape = bent(new IcosahedronGeometry(METEOR.radius, 16), (p) => p.multiplyScalar(1 + lumps(p)));
  const rock = new Mesh(painted(shape, (colour, p) => {
    const front = smooth(0.15 + (0.8 * p.z) / METEOR.radius);
    const crack = 1 - smooth(Math.abs(cracks(p)) / 0.3);
    colour.copy(BASALT).lerp(LAVA, Math.max(crack, 0.75 * front)).lerp(WHITE_HOT, front * Math.max(crack, 0.35 * front));
  }), new MeshBasicMaterial({ vertexColors: true, fog: false }));
  const flames = [wake('#ff4a08', 0.76, 4.6), wake('#ff9a2c', 0.62, 3), wake('#fff0b8', 0.45, 1.7)];
  const halo = createGlow();
  halo.material.depthTest = true;
  halo.material.color.copy(FLAME);
  halo.scale.setScalar(METEOR.radius * 5);
  const meteor = new Group();
  meteor.add(rock, halo, ...flames);
  meteor.userData.burn = () => {
    rock.rotation.z += 0.12;
    for (const flame of flames) flame.scale.set(between(0.85, 1.1), between(0.85, 1.1), between(0.8, 1.15));
  };
  return meteor;
}

// ---------------------------------------------------------------- fire

let fireTexture = null;

// A soft ball of fire facing the camera, drawn over whatever it is in the middle of.
export function createGlow() {
  fireTexture ??= paintFire();
  return new Sprite(new SpriteMaterial({
    map: fireTexture, color: LAVA, transparent: true, blending: AdditiveBlending, depthWrite: false, depthTest: false, fog: false,
  }));
}

// The explosion. `userData.burst(at)` sets it off, and resolves once it has burnt out.
export function createFireball() {
  const fireball = new Group();
  const balls = Array.from({ length: 22 }, createGlow);
  fireball.add(...balls);
  fireball.userData.burst = (at) => {
    const flights = balls.map((ball, n) => (n === 0
      ? { ball, way: new Vector3(), size: 4.5, from: 0, lasts: 0.5 }
      : { ball, way: new Vector3().randomDirection().multiplyScalar(1.3), size: between(1, 2.4), from: between(0, 0.14), lasts: between(0.45, 0.85) }));
    return tween({
      seconds: 1,
      easing: ease.linear,
      update: (passed) => {
        for (const { ball, way, size, from, lasts } of flights) {
          const k = MathUtils.clamp((passed - from) / lasts, 0, 1);
          const spread = ease.out(k);
          ball.position.copy(at).addScaledVector(way, spread);
          ball.scale.setScalar(size * (0.3 + 0.7 * spread));
          ball.material.color.copy(WHITE_HOT).lerp(FLAME, Math.min(1, k * 4));
          ball.material.opacity = passed < from ? 0 : (1 - k) ** 1.3;
        }
      },
    });
  };
  return fireball;
}

function paintFire() {
  const size = 128;
  const { canvas, ctx } = square(size);
  const random = seededRandom(31);
  const lump = (x, y, r, strength) => {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, `rgba(255,255,255,${strength})`);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);
  };
  lump(size / 2, size / 2, size * 0.46, 0.7);
  for (let n = 0; n < 16; n++) {
    const angle = random() * Math.PI * 2;
    const reach = size * (0.1 + 0.14 * random());
    lump(size / 2 + Math.cos(angle) * reach, size / 2 + Math.sin(angle) * reach, size * (0.08 + 0.12 * random()), 0.3);
  }
  return new CanvasTexture(canvas);
}

// ---------------------------------------------------------------- the burn on the floor

const SCORCH = 4.4; // metres across

// Soot and glowing cracks. `userData.burn(x, z)` leaves them on the floor there, and returns what takes them away again,
// unless something else has burnt it since.
export function createScorch() {
  const flat = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, fog: false };
  const soot = new MeshBasicMaterial({ ...flat, map: paintSoot() });
  const cracks = new MeshBasicMaterial({ ...flat, map: paintCracks(), color: LAVA, blending: AdditiveBlending });
  const plane = new PlaneGeometry(SCORCH, SCORCH).rotateX(-Math.PI / 2);
  const scorch = new Group();
  scorch.add(...[soot, cracks].map((material, n) => {
    const mesh = new Mesh(plane, material);
    mesh.position.y = 0.012 + 0.002 * n;
    mesh.renderOrder = n;
    return mesh;
  }));
  scorch.visible = false;
  let burns = 0;
  scorch.userData.burn = (x, z) => {
    const burn = ++burns;
    scorch.position.set(x, 0, z);
    scorch.rotation.y = Math.random() * Math.PI * 2;
    scorch.visible = true;
    soot.opacity = 1;
    tween({ seconds: METEOR.burns, easing: ease.linear, update: (k) => { if (burn === burns) cracks.opacity = (1 - k) ** 1.5; } });
    return () => tween({ seconds: 1.5, update: (k) => {
      if (burn !== burns) return;
      soot.opacity = 1 - k;
      scorch.visible = k < 1;
    } });
  };
  return scorch;
}

function paintSoot() {
  const size = 512;
  const { canvas, ctx } = square(size);
  const random = seededRandom(43);
  ctx.translate(size / 2, size / 2);
  for (let n = 0; n < 90; n++) {
    const reach = (size / 2) * (0.5 + 0.48 * random());
    const wide = 0.05 + 0.1 * random();
    ctx.rotate(random() * Math.PI * 2);
    const streak = ctx.createRadialGradient(0, 0, 0, 0, 0, reach);
    streak.addColorStop(0, 'rgba(8,5,4,0.35)');
    streak.addColorStop(0.5, 'rgba(8,5,4,0.22)');
    streak.addColorStop(1, 'rgba(8,5,4,0)');
    ctx.fillStyle = streak;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, reach, -wide, wide);
    ctx.fill();
  }
  return coloured(canvas);
}

function paintCracks() {
  const size = 512;
  const { canvas, ctx } = square(size);
  const random = seededRandom(47);
  ctx.translate(size / 2, size / 2);
  ctx.lineCap = 'round';
  const crack = (x, y, angle, length, width) => {
    for (let left = length; left > 0 && width > 0.4; left -= size * 0.03) {
      angle += (random() - 0.5) * 1.1;
      const [toX, toY] = [x + Math.cos(angle) * size * 0.03, y + Math.sin(angle) * size * 0.03];
      ctx.strokeStyle = `rgba(255,255,255,${Math.min(1, 0.25 + left / length)})`;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(toX, toY);
      ctx.stroke();
      if (random() < 0.16) crack(toX, toY, angle + (random() < 0.5 ? 0.8 : -0.8), left * 0.5, width * 0.6);
      [x, y, width] = [toX, toY, width * 0.93];
    }
  };
  for (let n = 0; n < 9; n++) crack(0, 0, ((n + random() * 0.6) / 9) * Math.PI * 2, size * (0.2 + 0.2 * random()), 7);
  return coloured(canvas);
}

function square(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return { canvas, ctx: canvas.getContext('2d') };
}

function coloured(canvas) {
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
