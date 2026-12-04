// The crowd: every spectator is one instance of a horse in a jacket, dressed and moved by the shader (see folk.js and
// motion.js). The nearest rows are modelled closely and the rest more simply; a few hold signs or flags; beyond them a
// carpet of flat figures fills the terraces; and phones flash in the dark of it.

import {
  AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, FrontSide, InstancedBufferAttribute, InstancedMesh, Matrix4,
  MeshLambertMaterial, Points, Quaternion, ShaderMaterial, UniformsLib, UniformsUtils, Vector3,
} from 'three';
import { seededRandom } from '../../scene/random.js';
import { SIGN_COUNT } from './venue/atlas.js';
import { createBuilder } from './venue/builder.js';
import { SHOULDER, horseFolk } from './venue/folk.js';
import { MOTION } from './venue/motion.js';

const COATS = ['#6c3418', '#6c3418', '#8f4019', '#8f4019', '#1e1a19', '#56585b', '#b8b6b0', '#c8984a', '#ece8df', '#a98a5a', '#7a4a42'];
const JACKETS = [
  '#ff1f8e', '#14c8f0', '#ffd21a', '#f2f4ff', '#1a2a6c', '#e0262c', '#ff7a1a', '#9be022', '#7a3fd0', '#0fb89a', '#23242c', '#f2f4ff',
];
const HEIGHT_OF_HEAD = 2.0;
const NEAR_ON_PHONES = 90;

const DRESS = /* glsl */`
  vec3 slotColour(float slot, vec4 look, vec3 coat, vec3 jacket, vec3 accent) {
    if (slot < 0.5) return coat;
    if (slot < 1.5) return jacket;
    if (slot < 2.5) return accent;
    if (slot < 3.5) return vec3(0.03, 0.045, 0.1);
    if (slot < 4.5) return mix(coat * 0.3, vec3(0.5, 0.36, 0.14), step(0.82, fract(look.x * 13.0)));
    if (slot < 5.5) return coat * 0.5 + 0.015;
    if (slot < 6.5) return vec3(0.01);
    if (slot < 7.5) return vec3(0.0);
    if (slot < 8.5) return mix(vec3(0.2, 0.1, 0.04), accent * 0.5, step(0.5, fract(look.x * 7.0)));
    return vec3(0.82, 0.8, 0.76);
  }`;

const BODY = /* glsl */`
  #include <begin_vertex>
  {
    vec4 move = crowdMove(look, instanceMatrix[3].xyz);
    float e = crowdEnergy(look, instanceMatrix[3].xyz);
    float v = part.y;
    bool shown = v < 0.5 || (v < 2.5 && abs(v - look.y) < 0.5) || (v > 2.5 && v < 3.5 && look.z > 0.5 && look.z < 1.5) || (v > 3.5 && fract(look.x * 9.0) > 0.55);
    if (!shown) transformed = vec3(0.0);
    float side = part.z;
    float raise = move.w;
    if (look.z > 1.5 && (look.z < 2.5 || side > 0.0)) raise = max(raise, 0.9);
    if (look.z > 0.5 && look.z < 1.5) raise = max(raise, 0.55);
    if (side != 0.0) {
      float angle = raise * (2.55 + 0.45 * sin(uTime * 7.0 + look.x * 40.0 + side)) + 0.06 * sin(uTime * 1.1 + look.x * 20.0 + side);
      vec3 pivot = vec3(side * ${SHOULDER.x.toFixed(2)}, ${SHOULDER.y.toFixed(2)}, 0.0);
      vec3 rel = transformed - pivot;
      rel = vec3(rel.x, rel.y * cos(angle) + rel.z * sin(angle), -rel.y * sin(angle) + rel.z * cos(angle));
      float splay = -side * 0.4 * raise;
      rel = vec3(rel.x * cos(splay) - rel.y * sin(splay), rel.x * sin(splay) + rel.y * cos(splay), rel.z);
      transformed = pivot + rel;
    }
    float nod = (0.03 + 0.14 * e + 0.1 * uCheer) * sin(uTime * crowdRate(e) * 1.0 + look.x * 6.2831) * smoothstep(1.48, 1.66, transformed.y) * (1.0 - abs(side));
    transformed.yz = vec2(1.5 + (transformed.y - 1.5) * cos(nod) - transformed.z * sin(nod), (transformed.y - 1.5) * sin(nod) + transformed.z * cos(nod));
    transformed.x += move.x * transformed.y * 0.5;
    transformed.y += move.y;
    transformed.z += move.z * transformed.y * 0.3;
  }`;

function folkMaterial(uniforms) {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 part;\nattribute vec4 look;\nattribute vec3 coat;\nattribute vec3 jacket;\nattribute vec3 accent;\n${MOTION}${DRESS}`)
      .replace('#include <color_vertex>', 'vColor = vec4(color * slotColour(part.x, look, coat, jacket, accent), 1.0);')
      .replace('#include <begin_vertex>', BODY);
  };
  return material;
}

// A sign on a stick, held above the head, painted from the atlas by `rect`.
function signGeometry() {
  const builder = createBuilder();
  const plain = '#cdbb98';
  builder.panel([0, 2.62, 0.14], [1, 0, 0], [0, 1, 0], 1.3, 0.82, '#ffffff', [0, 0, 1, 1]);
  builder.panel([0, 2.62, 0.139], [-1, 0, 0], [0, 1, 0], 1.3, 0.82, plain);
  builder.beam([0, 1.75, 0.14], [0, 2.3, 0.14], 0.045, '#3a2c20');
  return builder.geometry();
}

function flagGeometry() {
  const builder = createBuilder();
  builder.beam([0.36, 1.2, 0.16], [0.36, 3.25, 0.16], 0.045, '#3a2c20');
  const strips = 6;
  for (let i = 0; i < strips; i++) {
    const [x0, x1] = [0.36 + (i * 0.95) / strips, 0.36 + ((i + 1) * 0.95) / strips];
    const [u0, u1] = [0.05 + (i * 0.95) / strips, 0.05 + ((i + 1) * 0.95) / strips];
    builder.quad([[x0, 2.55, 0.16], [x1, 2.55, 0.16], [x1, 3.2, 0.16], [x0, 3.2, 0.16]], '#ffffff', [u0, 0, u1, 1]);
  }
  return builder.geometry();
}

function propMaterial(uniforms, map, side, extraVertex, uvVertex) {
  const material = new MeshLambertMaterial({ vertexColors: true, map, side });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 look;\nattribute vec4 rect;\nattribute vec3 jacket;\nattribute vec3 accent;\n${MOTION}`)
      .replace('#include <uv_vertex>', uvVertex)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n{\n  vec4 move = crowdMove(look, instanceMatrix[3].xyz);\n${extraVertex}\n}`);
  };
  return material;
}

const SIGN_VERTEX = /* glsl */`
  float roll = sin(uTime * 2.0 + look.x * 30.0) * 0.1;
  vec2 rel = transformed.xy - vec2(0.0, 1.9);
  transformed.xy = vec2(0.0, 1.9) + vec2(rel.x * cos(roll) - rel.y * sin(roll), rel.x * sin(roll) + rel.y * cos(roll));
  transformed.x += move.x * transformed.y * 0.5;
  transformed.y += move.y;`;

const FLAG_VERTEX = /* glsl */`
  float wave = step(0.03, uv.x) * uv.x;
  transformed.z += sin(uv.x * 7.0 - uTime * 8.0 + look.x * 20.0) * 0.14 * wave;
  transformed.y += cos(uv.x * 5.0 - uTime * 6.0) * 0.03 * wave;
  transformed.x += move.x * transformed.y * 0.5;
  transformed.y += move.y;`;

const instances = new Matrix4();
const turn = new Quaternion();
const UP = new Vector3(0, 1, 0);
const place = new Vector3();
const size = new Vector3();

export function createCrowd({ quality, atlas, spots, fill, uniforms }) {
  const random = seededRandom(8812);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const colour = new Color();

  const people = spots.map((spot) => dress(spot));
  function dress(spot) {
    const prop = random();
    return {
      ...spot,
      scale: random() < 0.06 ? 0.72 : 0.92 + random() * 0.2,
      look: [random(), [0, 1, 1, 1, 2, 2][Math.floor(random() * 6)], prop < 0.07 ? 2 : prop < 0.12 ? 3 : prop < 0.2 ? 1 : 0, 0.3 + random() * 0.9],
      coat: pick(COATS),
      jacket: pick(JACKETS),
      accent: pick(JACKETS),
      sign: Math.floor(random() * SIGN_COUNT),
    };
  }

  const closest = people.filter((person) => person.near).slice(0, quality === 'high' ? Infinity : NEAR_ON_PHONES);
  const near = new Set(closest);
  const far = people.filter((person) => !near.has(person));
  const meshes = [
    folkMesh(horseFolk(1), closest),
    folkMesh(horseFolk(0), far),
    propMesh(signGeometry(), people.filter((person) => person.look[2] === 2), signMaterial(), true),
    propMesh(flagGeometry(), people.filter((person) => person.look[2] === 3), flagMaterial(), false),
  ].filter(Boolean);

  function signMaterial() {
    return propMaterial(uniforms, atlas.texture, FrontSide, SIGN_VERTEX, '#ifdef USE_MAP\n vMapUv = mix(rect.xy, rect.zw, uv);\n#endif');
  }

  function flagMaterial() {
    const material = propMaterial(uniforms, null, DoubleSide, FLAG_VERTEX, '');
    const compile = material.onBeforeCompile;
    material.onBeforeCompile = (shader) => {
      compile(shader);
      shader.vertexShader = shader.vertexShader.replace(
        '#include <color_vertex>',
        'vColor = vec4(color * mix(vec3(1.0), mix(jacket, accent, step(0.5, uv.y)), step(0.03, uv.x)), 1.0);',
      );
    };
    return material;
  }

  function writeMatrices(mesh, list) {
    list.forEach((person, i) => {
      turn.setFromAxisAngle(UP, person.yaw);
      mesh.setMatrixAt(i, instances.compose(place.set(person.x, person.y, person.z), turn, size.setScalar(person.scale)));
    });
    mesh.frustumCulled = false;
  }

  function attribute(list, width, value) {
    const array = new Float32Array(list.length * width);
    list.forEach((person, i) => array.set(value(person), i * width));
    return new InstancedBufferAttribute(array, width);
  }

  function dressing(geometry, list) {
    geometry.setAttribute('look', attribute(list, 4, (person) => person.look));
    geometry.setAttribute('jacket', attribute(list, 3, (person) => colour.set(person.jacket).toArray()));
    geometry.setAttribute('accent', attribute(list, 3, (person) => colour.set(person.accent).toArray()));
  }

  function folkMesh(geometry, list) {
    if (!list.length) return null;
    dressing(geometry, list);
    geometry.setAttribute('coat', attribute(list, 3, (person) => colour.set(person.coat).toArray()));
    const mesh = new InstancedMesh(geometry, folkMaterial(uniforms), list.length);
    writeMatrices(mesh, list);
    return mesh;
  }

  function propMesh(geometry, list, material, signs) {
    if (!list.length) return null;
    dressing(geometry, list);
    geometry.setAttribute('rect', attribute(list, 4, (person) => (signs ? atlas.rect(`sign${person.sign}`) : [0, 0, 1, 1])));
    const mesh = new InstancedMesh(geometry, material, list.length);
    writeMatrices(mesh, list);
    return mesh;
  }

  return [...meshes, createFill(fill, uniforms, random), createFlashes(people, quality, uniforms, random)];
}

const POINT_SIZE = /* glsl */`
  uniform float uHeight;
  float pointSize(float metres, float depth) {
    return min(metres * projectionMatrix[1][1] * uHeight * 0.5 / depth, 96.0);
  }`;

// Flat figures for the far terraces: a head with ears over a jacket, always turned to the camera.
function createFill(fill, uniforms, random) {
  const geometry = new BufferGeometry();
  const colour = new Color();
  const positions = new Float32Array(fill.length * 3);
  const looks = new Float32Array(fill.length * 4);
  const coats = new Float32Array(fill.length * 3);
  const jackets = new Float32Array(fill.length * 3);
  fill.forEach((spot, i) => {
    positions.set([spot.x, spot.y + 1.3, spot.z], i * 3);
    looks.set([random(), 0.3 + random() * 0.9, 0.55 + random() * 0.5, random()], i * 4);
    coats.set(colour.set(COATS[Math.floor(random() * COATS.length)]).toArray(), i * 3);
    jackets.set(colour.set(JACKETS[Math.floor(random() * JACKETS.length)]).toArray(), i * 3);
  });
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('look', new Float32BufferAttribute(looks, 4));
  geometry.setAttribute('coat', new Float32BufferAttribute(coats, 3));
  geometry.setAttribute('jacket', new Float32BufferAttribute(jackets, 3));
  const material = new ShaderMaterial({
    uniforms: Object.assign(UniformsUtils.merge([UniformsLib.fog]), uniforms),
    fog: true,
    vertexShader: /* glsl */`
      #include <common>
      #include <fog_pars_vertex>
      attribute vec4 look;
      attribute vec3 coat;
      attribute vec3 jacket;
      uniform float uTime;
      uniform float uExcite;
      uniform float uCheer;
      ${POINT_SIZE}
      varying vec3 vCoat;
      varying vec3 vJacket;
      void main() {
        float e = clamp(uExcite * look.y, 0.0, 1.0);
        vec3 at = position;
        at.y += abs(sin(uTime * mix(2.4, 4.6, e) + look.x * 6.28)) * (0.02 + 0.2 * e * e) + abs(sin(uTime * 6.0 + look.x * 1.5)) * 0.5 * uCheer;
        vec4 mvPosition = modelViewMatrix * vec4(at, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = pointSize(2.7 * look.z, -mvPosition.z);
        vCoat = coat;
        vJacket = jacket;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <fog_pars_fragment>
      varying vec3 vCoat;
      varying vec3 vJacket;
      void main() {
        vec2 p = gl_PointCoord;
        vec2 head = (p - vec2(0.5, 0.27)) / vec2(0.075, 0.15);
        float isHead = step(dot(head, head), 1.0);
        vec2 ear = abs(p - vec2(0.5, 0.075)) - vec2(0.06, 0.0);
        float isEar = step(abs(ear.x), 0.02 + (p.y - 0.04) * 0.2) * step(0.04, p.y) * step(p.y, 0.14);
        float isBody = step(abs(p.x - 0.5), 0.17 - (1.0 - p.y) * 0.03) * step(0.42, p.y) * step(p.y, 0.97);
        float isNeck = step(abs(p.x - 0.5), 0.05) * step(0.38, p.y) * step(p.y, 0.45);
        float isArms = step(0.17, abs(p.x - 0.5)) * step(abs(p.x - 0.5), 0.24) * step(0.45, p.y) * step(p.y, 0.7);
        if (isHead + isEar + isBody + isNeck + isArms < 0.5) discard;
        vec3 colour = (isBody + isArms) > 0.5 ? vJacket : vCoat;
        colour *= 0.55 + 0.45 * smoothstep(1.0, 0.4, p.y);
        gl_FragColor = vec4(colour * 1.05, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

// Phones held up high, each flashing now and then; more often the louder the crowd.
function createFlashes(people, quality, uniforms, random) {
  const count = Math.min(quality === 'high' ? 160 : 60, people.length);
  const positions = new Float32Array(count * 3);
  const phases = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const person = people[Math.floor(random() * people.length)];
    positions.set([person.x, person.y + HEIGHT_OF_HEAD * person.scale + 0.3, person.z], i * 3);
    phases.set([random(), random()], i * 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('phase', new Float32BufferAttribute(phases, 2));
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec2 phase;
      uniform float uTime;
      uniform float uExcite;
      uniform float uCheer;
      ${POINT_SIZE}
      varying float vFlash;
      void main() {
        float rate = (0.1 + 0.5 * uExcite + 1.2 * uCheer) * (0.6 + phase.x);
        float flash = pow(max(0.0, 1.0 - fract(uTime * rate + phase.y) * 12.0), 2.0);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = pointSize(2.6, -mvPosition.z) * flash;
        vFlash = flash;
      }`,
    fragmentShader: /* glsl */`
      varying float vFlash;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float star = max(0.0, 1.0 - d) + 0.8 * max(0.0, 1.0 - abs(gl_PointCoord.x - 0.5) * 18.0) * max(0.0, 1.0 - d) + 0.8 * max(0.0, 1.0 - abs(gl_PointCoord.y - 0.5) * 18.0) * max(0.0, 1.0 - d);
        gl_FragColor = vec4(vec3(1.0, 0.96, 0.85) * star * vFlash * 1.6, 1.0);
      }`,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}
