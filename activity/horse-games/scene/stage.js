// The renderer, the light and the camera's lens: everything in front of which the hill and the horse are put.

import {
  ACESFilmicToneMapping, DirectionalLight, Fog, HemisphereLight, PCFShadowMap, PerspectiveCamera, Scene, Vector3,
  WebGLRenderer,
} from 'three';
import { createSky } from './sky.js';

// The way to the late sun: ahead of the rider and off to the right.
const SUN = new Vector3(-0.62, 0.46, 0.64).normalize();
const SHADOW_REACH = 46;
const SLOW_FRAME = 1 / 42;
const FAST_FRAME = 1 / 57;

export function createStage(canvas) {
  const handheld = matchMedia('(pointer: coarse)').matches;
  const quality = handheld ? 'low' : 'high';
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.fog = new Fog('#b3add2', 500, 5600);
  const camera = new PerspectiveCamera(62, 1, 0.15, 6500);

  const sun = new DirectionalLight('#ffcf98', 4.1);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(quality === 'high' ? 2048 : 1024);
  Object.assign(sun.shadow.camera, {
    left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 1, far: 420,
  });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  scene.add(sun, sun.target, new HemisphereLight('#8fb0ff', '#a9b2dc', 0.95));

  const sky = createSky(SUN);
  scene.add(sky.dome);
  scene.environment = sky.reflections(renderer);
  scene.environmentIntensity = 0.3;

  const sharpest = () => Math.min(devicePixelRatio, handheld ? 1.75 : 2);
  let ratio = sharpest();
  let frame = 1 / 60;
  let settled = 0;

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas.parentElement;
    if (!width || !height) return;
    ratio = Math.min(ratio, sharpest());
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas.parentElement);
  resize();

  // Draws fewer pixels on a machine that cannot keep up, and goes back to more once it can.
  function pace(dt) {
    frame += (Math.min(dt, 0.1) - frame) * 0.04;
    settled += dt;
    if (settled < 2.5 || document.hidden) return;
    const wanted = frame > SLOW_FRAME ? ratio * 0.82 : frame < FAST_FRAME ? ratio * 1.08 : ratio;
    const next = Math.min(sharpest(), Math.max(0.6, wanted));
    if (Math.abs(next - ratio) < 0.03) return;
    ratio = next;
    settled = 0;
    resize();
  }

  // The shadows fall round `point`, moved in steps so that their edges do not crawl.
  const step = (16 * SHADOW_REACH) / sun.shadow.mapSize.x;
  const stepped = (n) => Math.round(n / step) * step;
  function lightAround({ x, y, z }) {
    sun.target.position.set(stepped(x), stepped(y), stepped(z));
    sun.position.copy(sun.target.position).addScaledVector(SUN, 200);
  }

  return {
    renderer, scene, camera, quality, lightAround,
    render(dt) {
      pace(dt);
      sky.dome.position.copy(camera.position);
      renderer.render(scene, camera);
    },
  };
}
