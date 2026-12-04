// The show: fireworks over the stadium, confetti cannons along the landing and the flame and CO2 jets at the lip, all
// thrown into particle pools (see particles.js) and left to fly.

import { Color } from 'three';
import { COURSE, ground, halfWidth } from '../../course.js';
import { KIND, createPool } from './particles.js';

const BURSTS = ['#ff1f8e', '#14d8ff', '#ffd21a', '#ffffff', '#ff8a1a', '#a6ee2a'].map((hex) => new Color(hex).toArray());
const SECOND = ['#ffffff', '#ffd21a', '#14d8ff'].map((hex) => new Color(hex).toArray());
const FLAME = new Color('#ff6a10').toArray();
const FLAME_HOT = new Color('#ffb52e').toArray();
const CO2 = new Color('#e6f0ff').toArray();

export function createEffects(uniforms, quality) {
  const high = quality === 'high';
  const sparks = createPool(KIND.spark, high ? 2400 : 900, uniforms);
  const confetti = createPool(KIND.confetti, high ? 1600 : 600, uniforms);
  const flames = createPool(KIND.flame, high ? 700 : 280, uniforms);
  const smoke = createPool(KIND.smoke, high ? 240 : 100, uniforms);
  let random = 1;
  const next = () => {
    random = (random * 16807) % 2147483647;
    return random / 2147483647;
  };
  const between = (a, b) => a + (b - a) * next();
  const pick = (list) => list[Math.floor(next() * list.length)];
  const velocity = [0, 0, 0];
  const origin = [0, 0, 0];

  function shell(now, delay) {
    const x = between(-70, 70);
    const z = between(COURSE.fence - 150, COURSE.fence + 20);
    const floor = ground(x, z);
    const apex = floor + between(80, 135);
    const fuse = between(1.3, 1.9);
    const trail = high ? 14 : 7;
    for (let i = 0; i < trail; i++) {
      const t = (i / trail) * fuse;
      const lift = (apex - floor) * (1 - (1 - t / fuse) ** 2);
      origin[0] = x + between(-0.4, 0.4);
      origin[1] = floor + lift;
      origin[2] = z;
      sparks.add(origin, now + delay + t, [0, -2, 0], 0.8, [1, 0.7, 0.3], 4.5, -1, 1, 0, next() * 6);
    }
    const hue = pick(BURSTS);
    const count = high ? 130 : 56;
    origin[0] = x;
    origin[1] = apex;
    origin[2] = z;
    for (let i = 0; i < count; i++) {
      const theta = next() * Math.PI * 2;
      const lift = next() * 2 - 1;
      const flat = Math.sqrt(1 - lift * lift);
      const speed = between(20, 38);
      velocity[0] = Math.cos(theta) * flat * speed;
      velocity[1] = lift * speed;
      velocity[2] = Math.sin(theta) * flat * speed;
      const rgb = next() < 0.3 ? pick(SECOND) : hue;
      sparks.add(origin, now + delay + fuse, velocity, between(2.4, 3.8), rgb, between(4.5, 7), -7, 0.85, between(0, 8), next() * 6);
    }
  }

  function cannon(now, x, z) {
    const lean = Math.sign(-x);
    for (let i = 0; i < (high ? 62 : 24); i++) {
      origin[0] = x;
      origin[1] = ground(x, z) + 1;
      origin[2] = z + between(-1, 1);
      velocity[0] = lean * between(5, 17);
      velocity[1] = between(20, 36);
      velocity[2] = between(-9, 9);
      confetti.add(origin, now + next() * 0.5, velocity, between(5, 9), pick(BURSTS), between(1.0, 1.7), -6, between(0.9, 1.6), between(4, 12), next() * 6);
    }
  }

  return {
    fireworks(now) {
      const shells = high ? 8 : 4;
      for (let i = 0; i < shells; i++) shell(now, i * 0.4 + next() * 0.25);
    },
    confetti(now) {
      for (const z of high ? [470, 540, 610, 680, 750] : [520, 650]) {
        for (const side of [-1, 1]) cannon(now, side * (halfWidth(z) + 3), z);
      }
    },
    jets(now, power, nozzles) {
      for (const nozzle of nozzles) {
        const side = Math.sign(nozzle[0]);
        for (let i = 0; i < Math.round((high ? 100 : 44) * power); i++) {
          velocity[0] = side * between(-1, 7) * power;
          velocity[1] = between(30, 56) * (0.55 + 0.45 * power);
          velocity[2] = between(-4, 6);
          flames.add(nozzle, now + next() * 0.9, velocity, between(0.6, 1.3), next() < 0.35 ? FLAME_HOT : FLAME, between(6, 10), 6, 0.55, 0, next() * 6);
        }
        for (let i = 0; i < Math.round((high ? 28 : 12) * power); i++) {
          velocity[0] = side * between(-1, 6);
          velocity[1] = between(16, 30);
          velocity[2] = between(-3, 5);
          smoke.add(nozzle, now + next() * 1.1, velocity, between(2, 3.4), CO2, between(8, 13), -0.4, 0.8, 0, next() * 6);
        }
      }
    },
    flush() {
      for (const pool of [sparks, confetti, flames, smoke]) pool.flush();
    },
    objects: [sparks.points, confetti.points, flames.points, smoke.points],
  };
}
