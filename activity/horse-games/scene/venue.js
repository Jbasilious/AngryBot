// The venue of Horse Games: the stadium, the structures, the crowd and the show. `createVenue(stage)` adds it all to
// the stage's scene and gives back the handles the game plays it with.

import { Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial } from 'three';
import { createCrowd } from './crowd.js';
import { addBalconies } from './venue/balconies.js';
import { createAtlas } from './venue/atlas.js';
import { createBlimp } from './venue/blimp.js';
import { createBuilder } from './venue/builder.js';
import { createEffects } from './venue/effects.js';
import { addFences } from './venue/fences.js';
import { createGates } from './venue/gates.js';
import { dressGrandstand } from './venue/grandstand.js';
import { createHalos } from './venue/halos.js';
import { dressKicker } from './venue/kicker.js';
import { crowdUniforms } from './venue/motion.js';
import { scatterTerraces } from './venue/placement.js';
import { createScreens } from './venue/screens.js';
import { dressStart } from './venue/start.js';
import { addScreenFrames, addTowers } from './venue/towers.js';

const SCREEN_SPOTS = [{ x: -62, z: 868 }, { x: 62, z: 868 }];
const CHEER_SECONDS = 4;
const CONFETTI_ABOVE = 0.8;

export function createVenue(stage) {
  const { scene, renderer, quality } = stage;
  const uniforms = crowdUniforms();
  const atlas = createAtlas(renderer, quality);
  const parts = { solid: createBuilder(), cast: createBuilder(), glow: createBuilder(), banner: createBuilder() };
  const spots = [];

  const jets = dressKicker(parts, atlas.rect);
  dressStart(parts, atlas.rect, spots);
  addFences(parts, atlas.rect, quality);
  dressGrandstand(parts, atlas.rect, spots, quality);
  addBalconies(parts, spots, quality);
  const { halos: lamps, obstacles } = addTowers(parts, atlas.rect, quality);
  const screens = createScreens(addScreenFrames(parts, SCREEN_SPOTS, obstacles), quality);
  const { horses, fill } = scatterTerraces(quality, obstacles);
  spots.push(...horses);

  const gates = createGates();
  const halos = createHalos([...gates.halos, ...lamps], uniforms);
  const effects = createEffects(uniforms, quality);
  const blimp = createBlimp(quality);

  const steel = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.25 });
  const built = new Group();
  built.add(
    mesh(parts.solid, steel, { receive: true }),
    mesh(parts.cast, steel, { cast: true, receive: true }),
    mesh(parts.glow, new MeshBasicMaterial({ vertexColors: true })),
    mesh(parts.banner, new MeshLambertMaterial({ map: atlas.texture, vertexColors: true, emissive: '#ffffff', emissiveMap: atlas.texture, emissiveIntensity: 0.4 }), { receive: true }),
    ...gates.meshes,
    ...screens.meshes,
    blimp.mesh,
    halos.points,
    ...effects.objects,
    ...createCrowd({ quality, atlas, spots, fill, uniforms }),
  );
  scene.add(built);

  let excitement = uniforms.uExcite.value;
  let target = excitement;
  let cheering = 0;

  return {
    update(time, dt, rider) {
      uniforms.uTime.value = time;
      uniforms.uRider.value.copy(rider);
      uniforms.uHeight.value = renderer.domElement.height;
      excitement += (target - excitement) * (1 - Math.exp(-dt * 3));
      uniforms.uExcite.value = excitement;
      cheering = Math.max(0, cheering - dt / CHEER_SECONDS);
      uniforms.uCheer.value = cheering;
      gates.update(dt, halos.paint);
      blimp.update(time);
      effects.flush();
    },
    excite(level) {
      target = Math.min(1, Math.max(0, level));
    },
    cheer(strength) {
      cheering = Math.max(cheering, Math.min(1, strength));
      if (strength > CONFETTI_ABOVE) effects.confetti(uniforms.uTime.value);
    },
    gate: gates.pass,
    launch(power) {
      effects.jets(uniforms.uTime.value, Math.min(1, Math.max(0, power)), jets);
    },
    fireworks() {
      effects.fireworks(uniforms.uTime.value);
    },
    show: screens.show,
    reset() {
      gates.reset();
      cheering = 0;
    },
  };
}

function mesh(builder, material, { cast = false, receive = false } = {}) {
  const result = new Mesh(builder.geometry(), material);
  result.castShadow = cast;
  result.receiveShadow = receive;
  result.frustumCulled = false;
  return result;
}
