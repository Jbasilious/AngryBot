// The eyes: wet dark eyeballs with a horizontal pupil and a little white at the corners, set under a brow, with
// an upper lid that blinks, closes in sleep and droops when the horse is high. Being high also turns the whites
// red and lights up their veins.

import {
  AdditiveBlending, CanvasTexture, ConeGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, SRGBColorSpace,
  SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { painted } from './sculpt.js';
import { seededRandom } from './random.js';

const RADIUS = 0.036;
const LID = RADIUS * 1.14;
const LID_EDGE = 0.0055; // how thick a lid's edge is
// The upper lid covers the eyeball from the top down to OPEN radians from straight up; turning it CLOSE radians
// further brings it down to meet the lower lid.
const OPEN = 1.02;
const CLOSE = 1.15;
const LOWER_FROM = 2.2;
// How far the lid is shut: dozing, and as high as it gets.
export const LIDS_ASLEEP = 1;
export const LIDS_HIGH = 0.45;
// A glow sitting just inside the eyeball, under the lids, that lights it neon red as the horse gets really high.
// Past that, a haze of red light spilling out round the eyes, past the lids.
const GLOW_RADIUS = RADIUS * 1.06;
const HAZE_RADIUS = RADIUS * 1.9;

// The head's directions: down the face, out of the forehead, across to the horse's left.
const ALONG = new Vector3(0, -0.866, 0.5);
const OUT = new Vector3(0, 0.5, 0.866);
const ACROSS = new Vector3(1, 0, 0);

const optic = new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.25 });
let textures = null;

// Hangs both eyes on `head` (whose origin is the poll) centred on `at(side)`, a point in the head's own space:
// one mesh for both eyeballs, and an upper lid each. Returns the lids, to be turned, the eyes' material, to be
// reddened, and `skin`: the lower lids and brows, in the head's space, to be merged into the head's own mesh.
export function buildEyes(head, look, at, hide) {
  textures ??= paintTextures();
  const material = new MeshPhysicalMaterial({
    map: textures.map,
    emissiveMap: textures.veins,
    emissive: '#ff2414',
    emissiveIntensity: 0,
    roughness: 0.32,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
  });
  const upper = lidGeometry(look, 0, OPEN, OPEN);
  const lower = mergeGeometries([lidGeometry(look, LOWER_FROM, Math.PI - LOWER_FROM, LOWER_FROM), browGeometry(look)]);
  const balls = [];
  const glows = [];
  const hazes = [];
  const skin = [];
  const lids = [];
  for (const side of [1, -1]) {
    const outward = new Vector3().addScaledVector(ACROSS, side).addScaledVector(ALONG, 0.05).addScaledVector(OUT, 0.42).normalize();
    const up = OUT.clone().addScaledVector(outward, -OUT.dot(outward)).normalize();
    const right = new Vector3().crossVectors(up, outward);
    const socket = new Matrix4().makeBasis(right, up, outward).setPosition(...at(side));
    balls.push(new SphereGeometry(RADIUS, 32, 16).rotateX(Math.PI / 2).applyMatrix4(socket));
    glows.push(new SphereGeometry(GLOW_RADIUS, 16, 8).applyMatrix4(socket));
    hazes.push(new SphereGeometry(HAZE_RADIUS, 16, 8).applyMatrix4(socket));
    skin.push(lower.clone().applyMatrix4(socket));

    const pivot = new Group();
    socket.decompose(pivot.position, pivot.quaternion, pivot.scale);
    const hinge = new Group();
    hinge.add(new Mesh(upper, hide));
    pivot.add(hinge);
    head.add(pivot);
    lids.push(hinge);
  }
  head.add(new Mesh(mergeGeometries(balls), material));
  const glow = new Mesh(mergeGeometries(glows), new MeshBasicMaterial({
    color: '#ff1408', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, fog: false,
  }));
  glow.visible = false;
  const haze = new Mesh(mergeGeometries(hazes), new MeshBasicMaterial({
    color: '#ff2010', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, fog: false,
  }));
  haze.visible = false;
  head.add(glow, haze);
  return { lids, material, glow, haze, skin: mergeGeometries(skin) };
}

// One eye on its own, in the `material` of the head it came out of, looking along +Z and trailing what held it in.
export function createEyeball(material) {
  const nerve = painted(new ConeGeometry(RADIUS * 0.4, RADIUS * 4, 8).rotateX(-Math.PI / 2).translate(0, 0, -RADIUS * 2.6), '#a3282c');
  const eyeball = new Group();
  eyeball.add(new Mesh(new SphereGeometry(RADIUS, 24, 16).rotateX(Math.PI / 2), material), new Mesh(nerve, optic));
  for (const part of eyeball.children) part.castShadow = true;
  return eyeball;
}

// How shut the lids are, 0 to 1, and how high the horse is, 0 to 1.
// The red comes on slowly and then all at once: a couple of smokes only bloodshoot the whites, ten have the eyes
// glowing like a neon sign.
export function setEyes(eyes, shut, high) {
  for (const lid of eyes.lids) lid.rotation.x = CLOSE * shut;
  const neon = high ** 2;
  eyes.material.color.setRGB(1, 1 - 0.75 * high, 1 - 0.8 * high);
  eyes.material.emissiveIntensity = 1.8 * high + 7 * neon;
  eyes.glow.visible = neon > 0.01;
  eyes.glow.material.opacity = 0.95 * neon;
  eyes.haze.visible = high > 0.6;
  eyes.haze.material.opacity = 0.45 * Math.max(0, (high - 0.6) / 0.4) ** 2;
}

// A shell over the front of the eyeball from `from` radians below straight up, `length` radians long, in the coat,
// with a rolled edge at `edge` dark with lashes.
function lidGeometry(look, from, length, edge) {
  const shell = new SphereGeometry(LID, 20, 6, -0.35, Math.PI + 0.7, from, length);
  const rim = new TorusGeometry(LID * Math.sin(edge), LID_EDGE, 5, 20, Math.PI + 0.7)
    .rotateZ(-0.35)
    .rotateX(Math.PI / 2)
    .translate(0, LID * Math.cos(edge), 0);
  const coat = look.coat;
  painted(shell, (colour) => colour.set(coat).multiplyScalar(0.9));
  painted(rim, (colour) => colour.set(coat).multiplyScalar(0.5));
  return mergeGeometries([shell, rim]);
}

// The bony ridge arched over the eye, and the softer rim of the socket under it.
function browGeometry(look) {
  const brow = new TorusGeometry(LID * 0.92, 0.018, 6, 16, Math.PI * 0.9)
    .rotateZ(Math.PI * 0.05)
    .scale(1.2, 1, 0.45)
    .translate(0, 0.004, -0.012);
  const under = new TorusGeometry(LID * 1.0, 0.008, 5, 12, Math.PI * 0.8)
    .rotateZ(Math.PI * 1.1)
    .scale(1.15, 1, 0.5)
    .translate(0, -0.002, -0.008);
  for (const part of [brow, under]) painted(part, (colour) => colour.set(look.coat));
  return mergeGeometries([brow, under]);
}

// The eyeball is painted round its front: its pole (the top row of the canvas) looks straight out of the head.
// Across the canvas is the way round the pole, down it the angle from it.
function paintTextures() {
  const width = 512;
  const height = 256;
  const base = document.createElement('canvas');
  base.width = width;
  base.height = height;
  const ctx = base.getContext('2d');
  const image = ctx.createImageData(width, height);
  const veins = document.createElement('canvas');
  veins.width = width;
  veins.height = height;
  const v = veins.getContext('2d');
  const glow = v.createImageData(width, height);
  const random = seededRandom(11);
  for (let y = 0; y < height; y++) {
    const polar = ((y + 0.5) / height) * Math.PI;
    for (let x = 0; x < width; x++) {
      const round = ((x + 0.5) / width) * Math.PI * 2;
      const dx = -Math.cos(round) * Math.sin(polar);
      const dy = -Math.sin(round) * Math.sin(polar);
      const iris = Math.hypot(dx / 0.62, dy / 0.5);
      const pupil = Math.hypot(dx / 0.34, dy / 0.13);
      let rgb;
      if (pupil < 1) rgb = [8, 6, 6];
      else if (iris < 1) {
        const fibre = 0.85 + 0.3 * random();
        const limbus = 1 - 0.6 * Math.max(0, iris - 0.8) / 0.2;
        rgb = [74 * fibre * limbus, 44 * fibre * limbus, 26 * fibre * limbus];
      } else {
        const stain = Math.min(1, (iris - 1) / 0.25);
        rgb = [70 + 150 * stain, 52 + 145 * stain, 40 + 135 * stain];
      }
      const i = (y * width + x) * 4;
      image.data[i] = rgb[0];
      image.data[i + 1] = rgb[1];
      image.data[i + 2] = rgb[2];
      image.data[i + 3] = 255;
      glow.data[i] = iris < 1 ? 0 : 80 * Math.min(1, (iris - 1) / 0.2);
      glow.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

  // The whites, and veins running in from the corners toward the iris, in red on black: they light only as the
  // eye reddens.
  v.putImageData(glow, 0, 0);
  v.lineCap = 'round';
  for (let n = 0; n < 90; n++) vein(v, random, random() * width, height * (0.45 + 0.1 * random()), 2.2);
  const texture = (canvas) => {
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  return { map: texture(base), veins: texture(veins) };
}

// A wandering vein from (x, y) up toward the pole, thinning and sometimes forking.
function vein(ctx, random, x, y, thickness) {
  const stop = ctx.canvas.height * (0.2 + 0.06 * random());
  while (y > stop && thickness > 0.3) {
    const nx = x + (random() - 0.5) * 9;
    const ny = y - 3 - random() * 5;
    ctx.strokeStyle = `rgba(255, ${40 + random() * 30}, 30, ${0.55 + 0.4 * random()})`;
    ctx.lineWidth = thickness;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(nx, ny);
    ctx.stroke();
    x = nx;
    y = ny;
    thickness *= 0.96;
    if (random() < 0.06) vein(ctx, random, x, y, thickness * 0.7);
  }
}
