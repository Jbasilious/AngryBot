// The camera: behind the horse on the way down, looking where it is going to land while it is in the air, keeping up
// with it when it goes end over end, round to its face once it stops, and beside it before the start.

import { MathUtils, Vector3 } from 'three';
import { effects } from '../settings.js';
import { COURSE, onKicker, surface } from './course.js';
import { CAMERA } from './tuning.js';

const UP = new Vector3(0, 1, 0);
const CLEARANCE = 0.9;
const DEG = Math.PI / 180;

export function createCamera({ camera }) {
  camera.view = { enabled: true, fullWidth: 1, fullHeight: 1, offsetX: 0, offsetY: 0, width: 1, height: 1 };
  const way = new Vector3(0, 0, 1);   // which way it looks, eased
  const wanted = new Vector3();
  const focus = new Vector3();
  const at = new Vector3();
  const aim = new Vector3();
  const side = new Vector3();
  let far = 6;
  let lift = 2;
  let stopped = false;
  let round = 0;                      // how far it has come round to the front of a horse that has stopped
  let fov = CAMERA.fov;
  let lean = 0;
  let shake = 0;
  let wobble = 0;

  // A tall narrow screen needs a wider lens to see the same hill. A panel on the screen moves the middle of the picture
  // `aside`: to the right of it on a wide screen, above it on a tall one.
  function lens(degrees, dt, aside = 0) {
    const wide = camera.aspect > 1.1;
    camera.view.offsetX = wide ? -0.17 * aside : 0;
    camera.view.offsetY = wide ? 0 : 0.2 * aside;
    fov = dt ? MathUtils.damp(fov, degrees, 4, dt) : degrees;
    const tall = MathUtils.clamp(1 / camera.aspect, 1, 1.55);
    camera.fov = Math.min(100, (2 * Math.atan(Math.tan((fov * DEG) / 2) * tall)) / DEG);
    camera.updateProjectionMatrix();
  }

  function put(dt) {
    const strength = (shake ** 2 + wobble) * effects();
    at.x += (Math.random() - 0.5) * strength;
    at.y += (Math.random() - 0.5) * strength;
    shake = MathUtils.damp(shake, 0, 3.2, dt);
    camera.position.copy(at);
    side.copy(UP).applyAxisAngle(way, lean);
    camera.up.copy(side);
    camera.lookAt(aim);
  }

  function follow(ride, dt, cut) {
    const { mode, velocity, speed, air, position } = ride;
    const flying = mode === 'air' && air.big;
    const down = mode === 'tumble' || mode === 'rest';
    focus.copy(ride.body);

    if (mode === 'gate') wanted.set(0, -0.12, 1).normalize();
    else if (speed > 2.5) wanted.copy(velocity).divideScalar(speed);
    else wanted.set(way.x, 0, way.z).normalize();
    // Going up it looks past the horse at the sky; coming down, at the snow rushing up.
    if (flying) wanted.y = wanted.y * 0.8 - 0.1;
    else if (mode === 'snow' && onKicker(position.x, position.z)) wanted.y = Math.max(wanted.y, -0.3) - 0.04;
    else if (down && !stopped) wanted.y = Math.min(wanted.y, -0.25);
    else if (stopped) wanted.y = 0;
    wanted.normalize();
    const quick = cut ? Infinity : flying ? 3 : down ? 2.5 : 5.5;
    way.lerp(wanted, 1 - Math.exp(-quick * dt)).normalize();

    const tall = camera.aspect < 1 ? 1.12 : 1;
    const farWanted = flying ? 5 + 1.2 * MathUtils.smoothstep(air.time, 0.2, 1.6) : stopped ? 5.4 : down ? 5 : 5.1 - 0.018 * speed;
    const liftWanted = flying ? 0.8 : stopped ? 0.5 : down ? 1.4 : onKicker(position.x, position.z) ? 1.6 : 1.9;
    far = cut ? farWanted * tall : MathUtils.damp(far, farWanted * tall, 2.6, dt);
    lift = cut ? liftWanted : MathUtils.damp(lift, liftWanted, 3, dt);

    stopped = mode === 'rest' || (mode === 'snow' && position.z > COURSE.finish && speed < 16);
    round = cut ? 0 : mode === 'rest' && round > 2 ? round + 0.3 * dt : MathUtils.damp(round, stopped ? 2.5 : 0, 1.1, dt);
    aim.copy(way).applyAxisAngle(UP, round);
    at.copy(focus).addScaledVector(aim, -far * (1 - 0.25 * Math.min(1, round))).addScaledVector(UP, lift);
    const under = surface(at.x, at.z) + CLEARANCE;
    if (at.y < under) at.y = under;
    aim.multiplyScalar(2.5 * (1 - Math.min(1, round))).add(focus);
    aim.y += 0.25;

    lean = cut ? 0 : MathUtils.damp(lean, mode === 'snow' ? ride.turning * 0.16 : 0, 5, dt);
    wobble = mode === 'snow' ? 0.0022 * Math.max(0, speed - 26) * (ride.load > 0 ? 0.5 : 1) : 0;
    const fast = MathUtils.smoothstep(speed, 12, CAMERA.fastAt) * (flying ? 0.45 : down ? 0.25 : 1);
    lens(MathUtils.lerp(CAMERA.fov, CAMERA.fovFast, fast) - 18 * Math.min(1, round), cut ? 0 : dt);
    put(dt);
  }

  // Beside the horse at the gate, drifting, the valley beyond it.
  function pose(position, time, dt) {
    const angle = 1.15 + 0.25 * Math.sin(time * 0.22);
    const wide = camera.aspect > 1.1;
    const back = wide ? 6.8 : 8;
    at.set(position.x - Math.sin(angle) * back, position.y + 1.5 + 0.15 * Math.sin(time * 0.31), position.z - Math.cos(angle) * back);
    at.y = Math.max(at.y, surface(at.x, at.z) + 0.6);
    way.subVectors(position, at).normalize();
    aim.copy(position).addScaledVector(UP, 1.45);
    lean = wobble = shake = 0;
    lens(42, 0, 1);
    put(dt);
  }

  return {
    follow, pose,
    shake(strength) {
      shake = Math.min(1.1, Math.max(shake, strength));
    },
  };
}
