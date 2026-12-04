// A pool of points that fly by themselves: each one is born with a start, a velocity and a lifetime, and the vertex
// shader works out where it is from the clock, so nothing moves in JavaScript after it is added. Born in a ring,
// the oldest particle makes way for the newest.

import { AdditiveBlending, BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, NormalBlending, Points, ShaderMaterial } from 'three';

// Sparks twinkle, confetti tumbles, flames flare and smoke billows.
export const KIND = { spark: 0, confetti: 1, flame: 2, smoke: 3 };

const VERTEX = /* glsl */`
  attribute vec4 aOrigin;
  attribute vec4 aMotion;
  attribute vec4 aColour;
  attribute vec4 aPhysics;
  uniform float uTime;
  uniform float uHeight;
  varying vec4 vColour;
  varying float vAge;
  varying float vSeed;
  void main() {
    float age = uTime - aOrigin.w;
    float life = aMotion.w;
    float drag = max(aPhysics.y, 0.05);
    vec3 pull = vec3(0.0, aPhysics.x, 0.0);
    vec3 at = aOrigin.xyz + (aMotion.xyz - pull / drag) * ((1.0 - exp(-drag * age)) / drag) + pull * (age / drag);
    float fade = clamp(1.0 - age / life, 0.0, 1.0);
    float live = step(0.0, age) * step(age, life);
    float grow = KIND == 3 ? 0.5 + 1.8 * (1.0 - fade) : KIND == 2 ? 0.45 + 0.7 * fade : KIND == 0 ? 0.35 + 0.65 * fade : smoothstep(0.0, 0.12, fade);
    vec4 view = modelViewMatrix * vec4(at, 1.0);
    gl_Position = live > 0.5 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = live * min(aColour.w * grow * projectionMatrix[1][1] * uHeight * 0.5 / -view.z, 160.0);
    vColour = vec4(aColour.rgb, fade);
    vAge = age;
    vSeed = aPhysics.w + aPhysics.z * age;
  }`;

const FRAGMENT = /* glsl */`
  varying vec4 vColour;
  varying float vAge;
  varying float vSeed;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p) * 2.0;
    if (KIND == 1) {
      float turn = vSeed;
      vec2 q = vec2(cos(turn) * p.x + sin(turn) * p.y, -sin(turn) * p.x + cos(turn) * p.y);
      float flip = cos(vSeed * 1.7);
      if (abs(q.x) > 0.4 || abs(q.y) > 0.22 * abs(flip) + 0.03) discard;
      gl_FragColor = vec4(vColour.rgb * (0.7 + 0.3 * abs(flip)), 1.0);
    } else if (KIND == 0) {
      float twinkle = 0.65 + 0.35 * sin(vAge * 38.0 + vSeed);
      float star = pow(max(1.0 - d, 0.0), 2.2) + 0.5 * max(0.0, 1.0 - abs(p.x) * 14.0) * max(0.0, 1.0 - d) + 0.5 * max(0.0, 1.0 - abs(p.y) * 14.0) * max(0.0, 1.0 - d);
      gl_FragColor = vec4(vColour.rgb * 2.6, min(star * twinkle * vColour.a * 1.3, 1.0));
    } else if (KIND == 2) {
      vec3 hot = mix(vColour.rgb, vec3(1.0, 0.8, 0.4), pow(max(1.0 - d, 0.0), 3.5));
      gl_FragColor = vec4(hot * 1.15, pow(max(1.0 - d, 0.0), 1.4) * vColour.a);
    } else {
      gl_FragColor = vec4(vColour.rgb, pow(max(1.0 - d, 0.0), 1.2) * 0.38 * vColour.a);
    }
  }`;

export function createPool(kind, capacity, uniforms) {
  const attributes = ['aOrigin', 'aMotion', 'aColour', 'aPhysics'].map(() => new Float32BufferAttribute(new Float32Array(capacity * 4), 4).setUsage(DynamicDrawUsage));
  const [origin, motion, colour, physics] = attributes;
  for (let i = 0; i < capacity; i++) origin.setW(i, -1e9);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(capacity * 3), 3));
  ['aOrigin', 'aMotion', 'aColour', 'aPhysics'].forEach((name, i) => geometry.setAttribute(name, attributes[i]));
  const material = new ShaderMaterial({
    uniforms,
    defines: { KIND: kind },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: kind !== KIND.confetti,
    depthWrite: kind === KIND.confetti,
    blending: kind === KIND.smoke || kind === KIND.confetti ? NormalBlending : AdditiveBlending,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  let next = 0;
  let dirty = false;

  return {
    points,
    // Born at `at` on the clock's `born` (which may be in the future), moving at `velocity` m/s, gone after `life`
    // seconds. `pull` is gravity (negative is down), `drag` how fast the air slows it, `spin` how fast it turns.
    add(at, born, velocity, life, rgb, size, pull, drag, spin, seed) {
      origin.setXYZW(next, at[0], at[1], at[2], born);
      motion.setXYZW(next, velocity[0], velocity[1], velocity[2], life);
      colour.setXYZW(next, rgb[0], rgb[1], rgb[2], size);
      physics.setXYZW(next, pull, drag, spin, seed);
      next = (next + 1) % capacity;
      dirty = true;
    },
    flush() {
      if (!dirty) return;
      for (const attribute of attributes) attribute.needsUpdate = true;
      dirty = false;
    },
  };
}
