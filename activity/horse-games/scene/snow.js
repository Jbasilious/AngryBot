// The snow: the whole mountainside and the peaks round it as one skin, the kicker standing on it, and what makes
// them look like snow: combed corduroy where it is groomed, wind crust where it is not, glints, and the blue dye that
// shows a rider in the air where the ground is.

import { BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial } from 'three';
import { COURSE, centreHeight, ease, ground, halfWidth, hills, kickerHeight } from '../course.js';

// The course and what lies round it are modelled closely; the peaks beyond are a coarser skin that dips under it.
const NEAR = { left: -340, right: 340, back: -300, front: 1420 };
const FAR = { left: -4400, right: 4400, back: -2800, front: 5400, step: 48 };

export function createSnow(quality) {
  const material = snowMaterial();
  const land = new Mesh(landGeometry(quality === 'high' ? 2.5 : 4), material);
  const peaks = new Mesh(peaksGeometry(), material);
  const kicker = new Mesh(kickerGeometry(), material);
  land.receiveShadow = kicker.receiveShadow = true;
  kicker.castShadow = true;
  land.frustumCulled = false;
  return [land, peaks, kicker];
}

// The mountainside with the far peaks added on.
export function landscape(x, z) {
  const alongside = Math.max(0, Math.abs(x) - 130);
  const below = Math.max(0, z - 1010);
  const above = Math.max(0, -60 - z);
  const away = Math.hypot(alongside, below, above);
  let y = ground(x, Math.min(z, 1010));
  if (away === 0) return y;
  y -= 330 * ease(below / 900) * (1 - ease((below - 1500) / 1600));
  y += above * 0.42 * (1 - ease((above - 420) / 900));
  const far = ease((away - 120) / 1500);
  if (far > 0) y += far * (ridges(x / 1500 + 3.3, z / 1500 + 8.1) * 1250 - 330);
  return y;
}

function ridges(x, z) {
  let sum = 0;
  let size = 0.56;
  let carry = 1;
  for (let octave = 0; octave < 6; octave++) {
    const ridge = (1 - Math.abs(2 * hills(x, z) - 1)) ** 2;
    sum += ridge * size * carry;
    carry = Math.min(1, ridge * 1.6);
    size *= 0.5;
    [x, z] = [x * 1.7 + z * 1.1 + 5.2, z * 1.7 - x * 1.1 + 1.3];
  }
  return sum;
}

// Where to put vertices along one axis: `step` apart from `from` to `to`, and ever further apart out to the ends.
function spread(from, to, step, first, last, growth) {
  const inner = [];
  for (let at = from; at < to; at += step) inner.push(at);
  const before = [];
  for (let at = from, gap = step; at > first;) {
    gap *= growth;
    at = Math.max(first, at - gap);
    before.unshift(at);
  }
  const after = [to];
  for (let at = to, gap = step; at < last;) {
    gap *= growth;
    at = Math.min(last, at + gap);
    after.push(at);
  }
  return [...before, ...inner, ...after];
}

function landGeometry(step) {
  const xs = spread(-66, 66, 3, NEAR.left, NEAR.right, 1.13);
  const zs = spread(-30, 1010, step, NEAR.back, NEAR.front, 1.13);
  const positions = [];
  const groomed = [];
  for (const z of zs) {
    for (const x of xs) {
      positions.push(x, landscape(x, z), z);
      groomed.push(z > COURSE.deck && z < 960 ? ease((halfWidth(z) + 1.5 - Math.abs(x)) / 3) : 0);
    }
  }
  return skin(positions, groomed, zs.length, xs.length);
}

function peaksGeometry() {
  const positions = [];
  const groomed = [];
  let rows = 0;
  for (let z = FAR.back; z <= FAR.front; z += FAR.step, rows++) {
    for (let x = FAR.left; x <= FAR.right; x += FAR.step) {
      const inside = Math.min(x - NEAR.left, NEAR.right - x, z - NEAR.back, NEAR.front - z);
      positions.push(x, landscape(x, z) - 60 * ease(inside / 90), z);
      groomed.push(0);
    }
  }
  return skin(positions, groomed, rows, positions.length / 3 / rows);
}

// A wedge of packed snow: the riding surface, and banks spilling down from its edges to the hill. Its front is open,
// for the scaffold that holds it up.
function kickerGeometry() {
  const { transition, lip, kickerHalfWidth: half } = COURSE;
  const columns = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
  const positions = [];
  const groomed = [];
  const rows = 64;
  for (let row = 0; row <= rows; row++) {
    const z = transition + ((lip - transition) * row) / rows;
    const top = kickerHeight(z);
    const tall = Math.max(0, top - centreHeight(z));
    const bank = [half + 0.4 + tall * 0.3, top - tall - 2, z];
    const shoulder = [half + 0.35, top - 0.35, z];
    positions.push(-bank[0], bank[1], z, -shoulder[0], shoulder[1], z);
    for (const column of columns) positions.push(column * half, top + 0.02, z);
    positions.push(...shoulder, ...bank);
    groomed.push(0, 0, ...columns.map(() => 1), 0, 0);
  }
  return skin(positions, groomed, rows + 1, columns.length + 4);
}

function skin(positions, groomed, rows, columns) {
  const index = [];
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const a = row * columns + column;
      const b = a + columns;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('groomed', new Float32BufferAttribute(groomed, 1));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const NOISE = `
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }`;

const n = (value) => value.toFixed(2);

// The lines of dye: round the top of the kicker and across it where a pop is perfect, every 25 metres down the
// landing from the knuckle, and dashed down both edges of the course.
const DYE = `
  float line(float d, float width) {
    float soft = max(fwidth(d), 0.04);
    return (1.0 - smoothstep(width * 0.5 - soft * 0.5, width * 0.5 + soft, abs(d))) * min(1.0, width / soft);
  }
  float dye() {
    float lip = ${n(COURSE.lip)};
    float side = ${n(COURSE.kickerHalfWidth)};
    float kicker = step(${n(COURSE.transition + 20)}, vAt.z) * step(vAt.z, lip + 0.5);
    float marks = kicker * step(abs(vAt.x), side)
      * max(line(vAt.z - lip + 0.8, 0.9), max(line(vAt.z - lip + 18.0, 0.35), line(abs(vAt.x) - side + 0.8, 0.4)));
    float fromKnuckle = vAt.z - ${n(COURSE.knuckle)};
    float landing = step(-4.0, fromKnuckle) * step(vAt.z, ${n(COURSE.landingEnds + 30)});
    float rung = mod(fromKnuckle + 12.5, 25.0) - 12.5;
    marks = max(marks, landing * max(line(fromKnuckle, 1.6), line(rung, 0.55)));
    float edge = abs(vAt.x) - mix(15.6, 44.0, smoothstep(0.0, 70.0, vAt.z - lip));
    marks = max(marks, (1.0 - kicker) * step(0.35, fract(vAt.z / 9.0)) * line(edge, 0.45) * step(8.0, vAt.z));
    return marks * vGroomed * (0.72 + 0.28 * noise(vAt.xz * 5.0));
  }`;

const COLOUR = `
  float far = length(vViewPosition);
  float wild = (1.0 - vGroomed) * smoothstep(90.0, 320.0, length(max(abs(vAt.xz - vec2(0.0, 480.0)) - vec2(70.0, 560.0), 0.0)));
  float steep = 1.0 - normalize(vFacing).y + 0.16 * (noise(vAt.xz * 0.035) - 0.5) + 0.12 * (noise(vAt.xz * 0.011 + vAt.y * 0.02) - 0.5);
  vec3 rock = mix(vec3(0.13, 0.12, 0.16), vec3(0.27, 0.24, 0.28), noise(vec2(vAt.x + vAt.z, vAt.y * 3.0) * 0.03));
  float bare = wild * smoothstep(0.30, 0.42, steep);
  diffuseColor.rgb *= 0.93 + 0.07 * noise(vAt.xz * 0.11) + 0.03 * noise(vAt.xz * 1.7);
  diffuseColor.rgb = mix(diffuseColor.rgb, rock, bare);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.16, 0.52), 0.82 * dye());`;

const RELIEF = `
  {
    float combed = cos(vAt.x * 42.0) * 0.3 * vGroomed * smoothstep(26.0, 6.0, far);
    float crust = (1.0 - bare) * mix(0.55, 0.16, vGroomed);
    vec2 lumps = vec2(noise(vAt.xz * 0.9 + 0.35) - noise(vAt.xz * 0.9), noise(vAt.zx * 0.9 + 7.35) - noise(vAt.zx * 0.9 + 7.0));
    lumps += 0.7 * smoothstep(160.0, 20.0, far)
      * vec2(noise(vAt.xz * 4.1 + 0.3) - noise(vAt.xz * 4.1), noise(vAt.zx * 4.1 + 5.3) - noise(vAt.zx * 4.1 + 5.0));
    normal = normalize(normal + (viewMatrix * vec4(combed + lumps.x * crust, 0.0, lumps.y * crust, 0.0)).xyz);
  }`;

const GLINTS = `
  {
    vec2 grain = floor(vAt.xz * 110.0);
    float flake = smoothstep(0.5, 0.15, length(fract(vAt.xz * 110.0) - 0.5));
    vec3 tilt = normalize(vec3(hash(grain) - 0.5, 0.75, hash(grain + 9.7) - 0.5));
    float glint = pow(max(dot(tilt, normalize(normalize(cameraPosition - vAt) + vec3(-0.62, 0.46, 0.64))), 0.0), 700.0);
    totalEmissiveRadiance += vec3(2.4, 2.0, 1.6) * glint * flake * smoothstep(22.0, 3.0, far) * (1.0 - bare);
  }`;

function snowMaterial() {
  const material = new MeshStandardMaterial({ color: '#f3f6ff', roughness: 0.82 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float groomed;\nvarying float vGroomed;\nvarying vec3 vAt;\nvarying vec3 vFacing;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGroomed = groomed;\nvAt = position;\nvFacing = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vGroomed;\nvarying vec3 vAt;\nvarying vec3 vFacing;\n${NOISE}${DYE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>${COLOUR}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${RELIEF}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>${GLINTS}`);
  };
  return material;
}
