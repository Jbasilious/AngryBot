// Blood on the camera itself: splashes across the whole picture, running down it and gone again.

import { CanvasTexture, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from 'three';
import { seededRandom } from './random.js';
import { ease, tween } from './tween.js';

const LASTS = 2.8; // seconds
const SIZE = 512;
const drawing = new Vector2();

// `userData.splash()` throws it on.
export function createLens() {
  const uniforms = { map: { value: null }, grown: { value: 0 }, run: { value: 0 }, left: { value: 0 }, aspect: { value: 1 } };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 vAt;
      void main() {
        vAt = position.xy;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D map;
      uniform float grown;
      uniform float run;
      uniform float left;
      uniform float aspect;
      varying vec2 vAt;
      void main() {
        vec2 at = 0.5 + 0.5 * vAt * (aspect > 1.0 ? vec2(1.0, 1.0 / aspect) : vec2(aspect, 1.0));
        vec2 bent = at + 0.012 * sin(at.yx * 37.0 + 2.5 * sin(at * 23.0)) + 0.006 * sin(at.yx * 91.0 + 2.0 * sin(at * 67.0));
        float trickle = texture2D(map, at + vec2(0.004 * sin(at.y * 31.0 + at.x * 60.0), 0.0)).g;
        float thick = max(texture2D(map, bent).r - 1.0 + grown, 0.7 * (trickle - 1.0 + run) * step(0.01, trickle));
        float covers = smoothstep(0.0, 0.02, thick) * left;
        vec3 colour = mix(vec3(0.09, 0.001, 0.003), vec3(0.22, 0.004, 0.008), smoothstep(0.01, 0.2, thick));
        vec3 facing = normalize(vec3(-dFdx(thick), -dFdy(thick), 0.02));
        colour += 0.5 * pow(max(dot(facing, normalize(vec3(-0.5, 0.7, 0.9))), 0.0), 60.0);
        gl_FragColor = vec4(colour, mix(0.8, 0.96, smoothstep(0.0, 0.25, thick)) * covers);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const lens = new Mesh(new PlaneGeometry(2, 2), material);
  lens.frustumCulled = false;
  lens.renderOrder = 10;
  lens.visible = false;
  lens.onBeforeRender = (renderer) => {
    renderer.getDrawingBufferSize(drawing);
    uniforms.aspect.value = drawing.x / drawing.y;
  };
  uniforms.map.value = new CanvasTexture(paintSplashes());
  lens.userData.splash = () => {
    lens.visible = true;
    return tween({ seconds: LASTS, easing: ease.linear, update: (k) => {
      uniforms.grown.value = 0.8 * Math.min(1, k * 30) - 0.35 * k;
      uniforms.run.value = ease.out(Math.min(1, k * 1.4));
      uniforms.left.value = 1 - Math.max(0, (k - 0.65) / 0.35);
      lens.visible = k < 1;
    } });
  };
  return lens;
}

// In red, splashes, each brightest in its middle. In green, the runs down from them, each fading the way it goes.
function paintSplashes() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  const random = seededRandom(71);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.globalCompositeOperation = 'lighten';
  const blob = (x, y, radius) => {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, '#f00');
    glow.addColorStop(1, '#000');
    ctx.fillStyle = glow;
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  };
  for (let n = 0; n < 13; n++) {
    const [x, y] = [random() * SIZE, random() * SIZE];
    const radius = SIZE * (0.012 + 0.1 * random() ** 2.5);
    blob(x, y, radius);
    for (let fleck = 0; fleck < 18; fleck++) {
      const angle = random() * Math.PI * 2;
      const far = radius * (0.4 + 1.8 * random());
      blob(x + Math.cos(angle) * far, y + Math.sin(angle) * far, radius * (0.06 + 0.45 * random() ** 2));
    }
    if (radius < SIZE * 0.035) continue;
    for (let run = 0; run < 3; run++) {
      const width = 2 + random() * 3;
      const from = Math.round(x + (random() - 0.5) * radius);
      const length = SIZE * (0.08 + 0.3 * random());
      for (let across = -Math.ceil(width); across <= width; across++) {
        const top = y - length * 0.5 * (across / width) ** 2;
        const fade = ctx.createLinearGradient(0, top, 0, top + length);
        fade.addColorStop(0, '#0f0');
        fade.addColorStop(1, '#000');
        ctx.fillStyle = fade;
        ctx.fillRect(from + across, y, 1, length);
      }
    }
  }
  return canvas;
}
