// The eyes: wet brown balls bulging out of either side of the head, each with a pupil that is a bar across it. They look
// where the horse is going, show their whites and go their own ways when it is scared, and swim when it is dazed.

import { CanvasTexture, Color, Group, MathUtils, Matrix4, Mesh, MeshPhysicalMaterial, SRGBColorSpace, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seededRandom } from '../../scene/random.js';
import { painted } from '../../scene/sculpt.js';
import { lashGeometry } from './hair.js';

const EYE = { at: [0.105, 0.006, 0.168], radius: 0.034, out: [1, 0.12, 0.24], tilt: 0.5, flat: 0.55 };
const LID = EYE.radius * 1.09;
const LID_EDGE = 0.0025;
// The lids are drawn over the ball from corner to corner, and are this far above and below straight ahead when open.
const UPPER = 0.62;
const LOWER = 0.42;
const CLOSE = UPPER + LOWER - 0.08;
const BEHIND = 1.9;
const BLINK = 0.15;

// `head` is what the eyes are hung on; its z runs down the face and its y out of the forehead.
export function createEyes(head, look, { fur, strands, sky }) {
  const wet = new MeshPhysicalMaterial({ map: eyeball(), roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, envMap: sky, envMapIntensity: 0.3 });
  const upper = lid(look, UPPER, 1);
  const lower = lid(look, LOWER, -1);
  const lashes = lashGeometry(LID, UPPER);
  const basis = new Matrix4();
  const eyes = [1, -1].map((side) => {
    const outward = new Vector3(EYE.out[0] * side, EYE.out[1], EYE.out[2]).normalize();
    const up = new Vector3(0, Math.cos(EYE.tilt), -Math.sin(EYE.tilt));
    up.addScaledVector(outward, -up.dot(outward)).normalize();
    const eye = new Group();
    eye.quaternion.setFromRotationMatrix(basis.makeBasis(new Vector3().crossVectors(up, outward), up, outward));
    eye.position.set(EYE.at[0] * side, EYE.at[1], EYE.at[2]);
    eye.scale.z = EYE.flat;
    const ball = new Mesh(new SphereGeometry(EYE.radius, 40, 24).rotateX(Math.PI / 2), wet);
    const hinge = new Group();
    hinge.add(new Mesh(upper, fur), new Mesh(lashes, strands));
    eye.add(ball, hinge, new Mesh(lower, fur));
    head.add(eye);
    return { side, ball, hinge, turn: 0, tip: 0, toTurn: 0, toTip: 0, next: 0 };
  });

  let untilBlink = 2;
  let shut = 0;

  return {
    // All 0 to 1: `droop` is how far its lids have come down by themselves.
    update(time, dt, { scared, dazed, droop }) {
      untilBlink -= dt * (1 + 2 * dazed);
      if (untilBlink < -BLINK) untilBlink = 1.2 + 4 * Math.random();
      const blinking = untilBlink < 0 ? Math.sin((-untilBlink / BLINK) * Math.PI) : 0;
      shut = MathUtils.damp(shut, Math.max(0.45 * dazed, droop) - 0.3 * scared, 9, dt);
      for (const eye of eyes) {
        eye.next -= dt * (1 + 3 * scared);
        if (eye.next < 0) {
          eye.next = 0.4 + 1.6 * Math.random();
          const far = 0.12 + 0.5 * scared;
          eye.toTurn = -0.2 * eye.side * (1 - scared) + far * (2 * Math.random() - 1);
          eye.toTip = far * 0.6 * (2 * Math.random() - 1);
        }
        const swim = 0.42 * dazed;
        eye.turn = MathUtils.damp(eye.turn, eye.toTurn * (1 - dazed), 26, dt);
        eye.tip = MathUtils.damp(eye.tip, eye.toTip * (1 - dazed), 26, dt);
        eye.ball.rotation.set(eye.tip + swim * Math.sin(time * 2.6 * eye.side), eye.turn + swim * Math.cos(time * 2.6 * eye.side), 0);
        eye.hinge.rotation.x = CLOSE * Math.max(blinking, shut + (eye.side > 0 ? 0.12 * dazed : 0));
      }
    },
  };
}

// Half a shell, hinged at the corners of the eye, from its thick dark edge `open` above straight ahead (or below, if `way`
// is -1) to behind the ball.
function lid(look, open, way) {
  const skin = new Color(look.coat).lerp(new Color(look.muzzle), 0.28);
  const from = Math.PI / 2 + (way > 0 ? open : -open - BEHIND);
  const shell = new SphereGeometry(LID, 24, 40, from, BEHIND, 0, Math.PI).rotateZ(Math.PI / 2);
  const rim = new TorusGeometry(LID, LID_EDGE, 8, 40, Math.PI).rotateX(Math.PI / 2 - open * way);
  return mergeGeometries([painted(shell, skin), painted(rim, '#15100e')]);
}

// Painted round the front of the ball: the top row of the canvas looks straight out, across it is the way round and down
// it the angle from there.
function eyeball() {
  const [width, height] = [512, 256];
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(width, height);
  const random = seededRandom(11);
  const fibres = Array.from({ length: width }, () => 0.7 + 0.6 * random());
  for (let y = 0; y < height; y++) {
    const polar = ((y + 0.5) / height) * Math.PI;
    for (let x = 0; x < width; x++) {
      const round = ((x + 0.5) / width) * Math.PI * 2;
      const across = -Math.cos(round) * Math.sin(polar);
      const upward = -Math.sin(round) * Math.sin(polar);
      const iris = Math.hypot(across / 0.92, upward / 0.8);
      const pupil = (Math.abs(across) / 0.42) ** 3 + (Math.abs(upward) / 0.17) ** 2;
      const edge = MathUtils.smoothstep(iris, 0.8, 1);
      let rgb;
      if (pupil < 1) rgb = [7, 6, 9];
      else if (iris < 1) {
        const fibre = fibres[x] * (0.9 + 0.2 * random()) * (1 - 0.75 * edge) * (0.65 + 0.5 * MathUtils.smoothstep(pupil, 1, 5));
        rgb = [84 * fibre, 44 * fibre, 20 * fibre];
      } else {
        const white = MathUtils.smoothstep(iris, 1, 1.3);
        const red = random() < 0.04 ? 30 : 0;
        rgb = [60 + 165 * white, 42 + 165 * white - red, 32 + 158 * white - red];
      }
      image.data.set([...rgb, 255], (y * width + x) * 4);
    }
  }
  ctx.putImageData(image, 0, 0);
  ctx.strokeStyle = 'rgba(170, 40, 34, 0.5)';
  for (let n = 0; n < 46; n++) {
    let [x, y] = [random() * width, height * 0.5];
    ctx.lineWidth = 0.6 + random();
    ctx.beginPath();
    ctx.moveTo(x, y);
    while (y > height * (0.24 + 0.06 * random())) ctx.lineTo(x += 10 * (random() - 0.5), y -= 3 + 5 * random());
    ctx.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
