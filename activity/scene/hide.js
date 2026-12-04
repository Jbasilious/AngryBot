// What every horse is covered in: a short glossy coat over the colours painted into its vertices. The hair is a
// small tiling bump texture laid on from three sides by the shape's own position, so it stays put on the body as it
// moves and needs no texture coordinates.

import { CanvasTexture, MathUtils, MeshPhysicalMaterial, RepeatWrapping } from 'three';
import { seededRandom } from './random.js';

// The hair texture repeats every this many metres, and stands out this strongly.
const TILE = 0.06;
const BUMP = 0.8;

const hair = { value: null };
const splashes = { value: null };

// One horse's. `userData.drenched.value` is how much of its front is covered in blood, 0 to 1.
export function createHide() {
  const hide = new MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.58,
    specularIntensity: 0.45,
    sheen: 0.4,
    sheenRoughness: 0.45,
    sheenColor: '#cdbfae',
  });
  const drenched = { value: 0 };
  hide.userData.drenched = drenched;
  hide.onBeforeCompile = (shader) => grow(shader, drenched);
  return hide;
}

// The same hide with a round hole right through it, `radius` wide about the line through `centre` along `axis`, all in
// the shape's own space.
export function pierced(hide, centre, axis, radius) {
  const material = hide.clone();
  material.onBeforeCompile = (shader) => {
    hide.onBeforeCompile(shader);
    Object.assign(shader.uniforms, { holeCentre: { value: centre }, holeAxis: { value: axis }, holeRadius: { value: radius } });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', 'uniform vec3 holeCentre;\nuniform vec3 holeAxis;\nuniform float holeRadius;\n#include <common>')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        vec3 fromHole = vHairAt - holeCentre;
        if (length(fromHole - holeAxis * dot(fromHole, holeAxis)) < holeRadius) discard;`);
  };
  return material;
}

// The same hide running down it and turning to `wax`, all of it once `melted.value` is 1, with nothing left of it that is lower
// in the room than `surface.value`.
export function melting(hide, melted, surface, wax) {
  const material = hide.clone();
  material.onBeforeCompile = (shader) => {
    hide.onBeforeCompile(shader);
    Object.assign(shader.uniforms, { melted, surface, wax: { value: wax } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `uniform float melted;
        varying float vHeight;
        #include <common>`)
      .replace('#include <project_vertex>', `
        vec4 sagged = modelMatrix * vec4(transformed, 1.0);
        float runs = sin(position.x * 43.0 + 2.0 * sin(position.z * 29.0)) * sin(position.z * 47.0 + position.y * 5.0);
        sagged.y -= melted * (0.04 + 0.13 * smoothstep(0.0, 0.9, runs));
        vHeight = sagged.y;
        vec4 mvPosition = viewMatrix * sagged;
        gl_Position = projectionMatrix * mvPosition;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `uniform float melted;
        uniform float surface;
        uniform vec3 wax;
        varying float vHeight;
        #include <common>`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (vHeight < surface) discard;`)
      .replace('#include <roughnessmap_fragment>', `
        float streaks = texture2D(splashMap, vec2(1.7 * (vHairAt.x + vHairAt.z), 0.5 * vHairAt.y)).r;
        float waxy = smoothstep(0.0, 0.25, 1.3 * melted - 0.3 * streaks - 0.5 * clamp(vHeight - surface, 0.0, 1.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, wax, waxy);
        hairLevel = mix(hairLevel, 0.5, waxy);
        #include <roughnessmap_fragment>`)
      .replace('#include <metalnessmap_fragment>', `roughnessFactor = mix(roughnessFactor, 0.18, waxy);
        #include <metalnessmap_fragment>`);
  };
  return material;
}

function grow(shader, drenched) {
  hair.value ??= paintHair();
  splashes.value ??= paintSplashes();
  Object.assign(shader.uniforms, { hairMap: hair, splashMap: splashes, drenched });
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vHairAt;\nvarying vec3 vHairFacing;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHairAt = position;\nvHairFacing = normal;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      uniform sampler2D hairMap;
      uniform sampler2D splashMap;
      uniform float drenched;
      varying vec3 vHairAt;
      varying vec3 vHairFacing;
      float hairHeight() {
        vec3 w = pow(abs(normalize(vHairFacing)), vec3(4.0));
        w /= w.x + w.y + w.z;
        vec3 p = vHairAt * ${(1 / TILE).toFixed(3)};
        return texture2D(hairMap, p.zy).r * w.x + texture2D(hairMap, p.xz).r * w.y + texture2D(hairMap, p.xy).r * w.z;
      }
      vec3 hairNormal(vec3 at, vec3 n, vec2 slope, float facing) {
        vec3 sx = normalize(dFdx(at));
        vec3 sy = normalize(dFdy(at));
        vec3 r1 = cross(sy, n);
        vec3 r2 = cross(n, sx);
        float det = dot(sx, r1) * facing;
        return normalize(abs(det) * n - sign(det) * (slope.x * r1 + slope.y * r2));
      }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      float hairLevel = hairHeight();
      diffuseColor.rgb *= 0.86 + 0.28 * hairLevel;
      float splash = texture2D(splashMap, vHairAt.xy * 1.3 + vHairAt.z * 0.9).r * smoothstep(-0.7, 0.5, normalize(vHairFacing).z);
      float soaked = drenched > 0.0 ? smoothstep(0.0, 0.05, splash - 1.0 + drenched) : 0.0;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.004, 0.007), soaked);`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, soaked);')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal = hairNormal(-vViewPosition, normal, vec2(dFdx(hairLevel), dFdy(hairLevel)) * ${BUMP.toFixed(3)}, faceDirection);`);
}

// Splashes of all sizes, wrapping at every edge, each brightest in its middle: the more blood, the darker a point it covers.
function paintSplashes() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const random = seededRandom(37);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'lighten';
  for (let n = 0; n < 420; n++) {
    const [x, y] = [random() * size, random() * size];
    const radius = size * (0.008 + 0.11 * random() ** 4);
    const brightest = Math.round(255 * MathUtils.lerp(0.45, 1, random()));
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        const blob = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, radius);
        blob.addColorStop(0, `rgb(${brightest},${brightest},${brightest})`);
        blob.addColorStop(1, '#000');
        ctx.fillStyle = blob;
        ctx.fillRect(x + dx - radius, y + dy - radius, 2 * radius, 2 * radius);
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

// Fine hairs lying mostly one way, in light and dark streaks, wrapping at every edge.
function paintHair() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const random = seededRandom(31);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  ctx.lineCap = 'round';
  for (let n = 0; n < 2600; n++) {
    const x = random() * size;
    const y = random() * size;
    const length = 10 + random() * 26;
    const angle = 1.45 + (random() - 0.5) * 0.5;
    const shade = random() < 0.5 ? 30 + random() * 60 : 170 + random() * 80;
    ctx.strokeStyle = `rgba(${shade},${shade},${shade},0.5)`;
    ctx.lineWidth = 0.8 + random() * 1.4;
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        ctx.beginPath();
        ctx.moveTo(x + dx, y + dy);
        ctx.lineTo(x + dx + Math.cos(angle) * length, y + dy + Math.sin(angle) * length);
        ctx.stroke();
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}
