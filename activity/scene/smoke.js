// A joint, and the smoke that comes off it and out of whoever is smoking it. The smoke is one cloud of soft points
// per horse, drawn only while any of it is still in the air.

import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Group, LinearSRGBColorSpace, Mesh,
  MeshStandardMaterial, Points, ShaderMaterial, SphereGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seededRandom } from './random.js';
import { painted } from './sculpt.js';

const LENGTH = 0.21;
const SIZE = 2.4;
const PUFFS = 900;
const DRAG = 1.6;
const RISE = 0.09;
const SMOKE = '#9ea3a8';

const paper = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
// The paper, the card crutch at the mouth end, and the ash at the lit end, as one shape.
const wrapping = mergeGeometries([
  painted(new CylinderGeometry(0.028, 0.013, LENGTH, 14, 1, true).translate(0, LENGTH / 2, 0), '#efe6d2'),
  painted(new CylinderGeometry(0.0135, 0.0135, 0.03, 14).translate(0, 0.015, 0), '#b89a6a'),
  painted(new CylinderGeometry(0.027, 0.028, 0.02, 14).translate(0, LENGTH - 0.01, 0), '#5d5853'),
]);
const tipGeometry = new SphereGeometry(0.028, 14, 8).scale(1, 0.55, 1).translate(0, LENGTH, 0);

const drawing = new Vector2();
let puffTexture = null;
const puffMaterials = {}; // by colour

// A joint lying along +Y from its crutch at the origin to its lit end. Its `ember` brightens as it is drawn on and
// `tip` is where the lit end is.
export function createSpliff() {
  const spliff = new Group();
  const ember = new MeshStandardMaterial({ color: '#3a1408', emissive: '#ff5c1c', emissiveIntensity: 1.5 });
  spliff.add(new Mesh(wrapping, paper), new Mesh(tipGeometry, ember));
  spliff.userData.ember = ember;
  spliff.userData.tip = new Vector3(0, LENGTH + 0.016, 0);
  spliff.scale.setScalar(SIZE);
  spliff.visible = false;
  return spliff;
}

// A cloud of smoke, or of anything else as fine, hung on `parent`, in its space. `puff(at, velocity, size)` lets out a puff, and `update(dt)`
// moves every puff on.
export function createSmoke(parent, colour = SMOKE) {
  puffTexture ??= paintPuff();
  puffMaterials[colour] ??= new ShaderMaterial({
    uniforms: { map: { value: puffTexture }, scale: { value: 800 }, colour: { value: new Color().setStyle(colour, LinearSRGBColorSpace) } },
    vertexShader: `
      attribute float size;
      attribute float alpha;
      attribute float spin;
      uniform float scale;
      varying float vAlpha;
      varying float vSpin;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = size * scale / -view.z;
        vAlpha = alpha;
        vSpin = spin;
      }`,
    fragmentShader: `
      uniform sampler2D map;
      uniform vec3 colour;
      varying float vAlpha;
      varying float vSpin;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float c = cos(vSpin), s = sin(vSpin);
        vec2 uv = vec2(c * p.x - s * p.y, s * p.x + c * p.y) + 0.5;
        float a = texture2D(map, uv).r * vAlpha;
        gl_FragColor = vec4(colour, a);
      }`,
    transparent: true,
    depthWrite: false,
  });
  const puffMaterial = puffMaterials[colour];

  const position = new BufferAttribute(new Float32Array(PUFFS * 3), 3);
  const size = new BufferAttribute(new Float32Array(PUFFS), 1);
  const alpha = new BufferAttribute(new Float32Array(PUFFS), 1);
  const spin = new BufferAttribute(new Float32Array(PUFFS), 1);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setAttribute('size', size);
  geometry.setAttribute('alpha', alpha);
  geometry.setAttribute('spin', spin);
  const cloud = new Points(geometry, puffMaterial);
  cloud.frustumCulled = false;
  cloud.visible = false;
  cloud.renderOrder = 2;
  cloud.onBeforeRender = (renderer, scene, camera) => {
    puffMaterial.uniforms.scale.value = renderer.getDrawingBufferSize(drawing).y * 0.5 * camera.projectionMatrix.elements[5];
  };
  parent.add(cloud);

  const puffs = Array.from({ length: PUFFS }, () => ({
    at: new Vector3(), velocity: new Vector3(), age: 0, life: 0, size: 0, grow: 0, spin: 0, turn: 0, thick: 0,
  }));
  let next = 0;

  return {
    puff(at, velocity, startSize, thick = 0.5, life = 3) {
      const p = puffs[next];
      next = (next + 1) % PUFFS;
      p.at.set(at.x + spread(startSize), at.y + spread(startSize), at.z + spread(startSize));
      p.velocity.set(velocity.x + spread(0.04), velocity.y + spread(0.04), velocity.z + spread(0.04));
      p.age = 0;
      p.life = life * (0.8 + 0.4 * Math.random());
      p.size = startSize;
      p.grow = startSize * (2.5 + 2 * Math.random());
      p.spin = Math.random() * 6.3;
      p.turn = (Math.random() - 0.5) * 1.2;
      p.thick = thick;
      cloud.visible = true;
    },
    update(dt, time) {
      if (!cloud.visible) return;
      let live = 0;
      for (let n = 0; n < PUFFS; n++) {
        const p = puffs[n];
        let a = 0;
        if (p.age < p.life) {
          p.age += dt;
          const k = p.age / p.life;
          p.velocity.multiplyScalar(Math.exp(-DRAG * dt));
          p.velocity.y += RISE * dt;
          p.velocity.x += 0.02 * Math.sin(time * 1.7 + n) * dt;
          p.velocity.z += 0.02 * Math.cos(time * 1.3 + n * 1.7) * dt;
          p.at.addScaledVector(p.velocity, dt);
          p.spin += p.turn * dt;
          a = p.thick * Math.min(1, k * 8) * (1 - k) ** 1.6;
          live++;
        }
        position.setXYZ(n, p.at.x, p.at.y, p.at.z);
        size.setX(n, p.size + p.grow * Math.sqrt(Math.min(1, p.age / p.life)));
        alpha.setX(n, a);
        spin.setX(n, p.spin);
      }
      position.needsUpdate = size.needsUpdate = alpha.needsUpdate = spin.needsUpdate = true;
      if (live === 0) cloud.visible = false;
    },
  };
}

// A random amount between -`size` and `size`.
function spread(size) {
  return (Math.random() * 2 - 1) * size;
}

// A soft, lumpy round puff, white where it is thick.
function paintPuff() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const random = seededRandom(23);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  for (let n = 0; n < 14; n++) {
    const angle = random() * Math.PI * 2;
    const reach = random() * size * 0.16;
    const x = size / 2 + Math.cos(angle) * reach;
    const y = size / 2 + Math.sin(angle) * reach;
    const r = size * (0.14 + random() * 0.14);
    const blob = ctx.createRadialGradient(x, y, 0, x, y, r);
    blob.addColorStop(0, 'rgba(255,255,255,0.35)');
    blob.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = blob;
    ctx.fillRect(0, 0, size, size);
  }
  return new CanvasTexture(canvas);
}
