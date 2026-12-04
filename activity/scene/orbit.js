// What a call to Tel Aviv takes: the phone it is made on, the office it is answered in, the satellite that gets the order, and the
// beam that comes down.

import {
  AdditiveBlending, BackSide, BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, MathUtils, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, NormalBlending, PlaneGeometry, Points, PointsMaterial, RepeatWrapping, SphereGeometry, SRGBColorSpace, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box } from './kit.js';
import { TABLE } from './layout.js';
import { createGlow } from './meteor.js';
import { seededRandom } from './random.js';
import { painted, turned } from './sculpt.js';

const BLUE = '#0038b8';
const WHITE = '#f4f4f0';
// Brighter than white, so that they still glow with the room dimmed.
const CORE = new Color(3.2, 4.6, 8);
const SHEATH = new Color(0.05, 0.5, 3.4);
// What the beam lights the room with, and the button the office.
export const BEAM_LIGHT = new Color('#8fb4ff');
export const ALARM_LIGHT = new Color('#ff2a1a');
// Unlit things are shown this much darker, to sit with what the room's light falls on.
const SHADE = '#a9a9a9';
const EARTH = { radius: 30, at: [0, -36, -10] };
const MUZZLE = -1.34; // under the satellite's middle
const OVER_SMOKE = 3; // drawn after it, to shine through it
const between = MathUtils.randFloat;

const solid = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: DoubleSide });

function merged(material, ...parts) {
  return new Mesh(mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part))), material);
}

function texture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'), width, height);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function unlit(map) {
  return new MeshBasicMaterial({ map, color: SHADE, fog: false });
}

let flag = null;

function flagTexture() {
  flag ??= texture(352, 256, paintFlag);
  return flag;
}

// Eleven by eight: two stripes, and the star between them.
function paintFlag(ctx, width, height) {
  const unit = height / 160;
  ctx.fillStyle = WHITE;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = ctx.strokeStyle = BLUE;
  for (const top of [15, 120]) ctx.fillRect(0, top * unit, width, 25 * unit);
  ctx.lineWidth = 5.5 * unit;
  for (const turn of [0, Math.PI]) {
    ctx.beginPath();
    for (let corner = 0; corner < 3; corner++) {
      const angle = turn - Math.PI / 2 + (corner * Math.PI * 2) / 3;
      ctx.lineTo(width / 2 + 31 * unit * Math.cos(angle), height / 2 + 31 * unit * Math.sin(angle));
    }
    ctx.closePath();
    ctx.stroke();
  }
}

// ---------------------------------------------------------------- the phones

// Held by its bottom end, standing along +Z with its screen facing +Y: the number it is ringing is on it.
export function createPhone() {
  const screen = new Mesh(
    new PlaneGeometry(0.096, 0.192).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0.0095, 0.075),
    new MeshBasicMaterial({ map: texture(128, 256, paintCall), fog: false }),
  );
  const phone = new Group().add(merged(solid, painted(new BoxGeometry(0.108, 0.018, 0.21).translate(0, 0, 0.075), '#c4c8d0')), screen);
  phone.children[0].castShadow = true;
  return phone;
}

function paintCall(ctx, width, height) {
  ctx.fillStyle = '#0a0f1e';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8fa3cc';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText('calling', width / 2, 26);
  ctx.fillText('Tel Aviv', width / 2, 168);
  ctx.save();
  ctx.translate(width / 2 - 44, 44);
  paintFlag(ctx, 88, 64);
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText('BIG YAHU', width / 2, 146);
  ctx.fillStyle = '#d5262e';
  ctx.beginPath();
  ctx.arc(width / 2, 214, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(width / 2 - 11, 211, 22, 6);
}

// The red one, off its cradle: held by its middle, along +Z.
export function createReceiver() {
  const red = '#b3121a';
  const end = (z) => painted(new CylinderGeometry(0.046, 0.04, 0.05, 12).translate(0, 0.03, z), red);
  return merged(solid, painted(new BoxGeometry(0.05, 0.04, 0.27), red), end(0.115), end(-0.115));
}

// ---------------------------------------------------------------- the office

const BUTTON = { x: 0.2, z: 1.4, radius: 0.12, travel: 0.035 };

// Big Yahu's office, about the floor under his chair, which faces +Z: his desk with his name and the button on it, and the flag on
// the wall behind him. `userData.press(k)` pushes the button in and lights it, from 0 to 1.
export function createOffice() {
  const top = TABLE.height;
  const oak = '#3d2617';
  const leather = '#1c1210';
  const furniture = merged(
    solid,
    painted(new PlaneGeometry(12, 9).rotateX(-Math.PI / 2).translate(0, 0, 1), '#151c30'),
    painted(new PlaneGeometry(12, 9).translate(0, 3, -1.3), '#2b3040'),
    painted(box(3.4, 0.1, 1.5, 0, top - 0.05, 1.7), '#4c2f1d'),
    painted(box(3.2, top - 0.1, 0.08, 0, (top - 0.1) / 2, 2.38), oak),
    ...[-1, 1].map((side) => painted(box(0.08, top - 0.1, 1.4, side * 1.56, (top - 0.1) / 2, 1.7), oak)),
    painted(box(0.95, 0.14, 0.9, 0, 0.72, 0), leather),
    painted(box(0.95, 1.9, 0.14, 0, 1.7, -0.5), leather),
    painted(box(0.36, 0.07, 0.36, BUTTON.x, top + 0.035, BUTTON.z), '#d8b21c'),
    painted(box(0.84, 0.2, 0.03, -0.6, top + 0.1, 2), '#15100c'),
  );
  const cap = new MeshStandardMaterial({ color: '#c4121a', emissive: '#ff1408', emissiveIntensity: 0, roughness: 0.3 });
  const button = new Mesh(new SphereGeometry(BUTTON.radius, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1), cap);
  const banner = new Mesh(new PlaneGeometry(3.3, 2.4).translate(0, 2.75, -1.28), unlit(flagTexture()));
  const name = new Mesh(new PlaneGeometry(0.8, 0.175).translate(-0.6, top + 0.1, 2.017), unlit(texture(256, 56, paintName)));
  const office = new Group().add(furniture, button, banner, name);
  office.userData.press = (k) => {
    button.position.set(BUTTON.x, top + 0.07 - BUTTON.travel * k, BUTTON.z);
    cap.emissiveIntensity = 0.5 * k;
  };
  office.userData.press(0);
  return office;
}

function paintName(ctx, width, height) {
  ctx.fillStyle = '#b8923a';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#17110b';
  ctx.fillRect(4, 4, width - 8, height - 8);
  ctx.fillStyle = '#e2bb55';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('BIG YAHU', width / 2, height / 2 + 2);
}

// ---------------------------------------------------------------- the satellite

// Low orbit, about the middle of a satellite in its country's colours, with the world under it. `userData.craft` is the satellite,
// which fires along its own -Y; `charge(k)` lights its gun up, from 0 to 1, and `fire(on)` is the beam.
export function createOrbit() {
  const hull = new MeshStandardMaterial({ color: WHITE, roughness: 0.5 });
  const flagged = unlit(flagTexture());
  const cells = texture(64, 64, paintCells);
  cells.wrapS = cells.wrapT = RepeatWrapping;
  cells.repeat.set(8, 3);
  const wing = (side) => new BoxGeometry(2.6, 0.03, 0.95).translate(side * 2.3, 0, 0);
  const strut = (side) => painted(new CylinderGeometry(0.04, 0.04, 0.5, 8).rotateZ(Math.PI / 2).translate(side * 0.86, 0, 0), '#c9ccd2');
  const band = (y) => painted(box(1.42, 0.16, 1.02, 0, y, 0), BLUE);
  const ring = (y) => painted(new CylinderGeometry(0.23, 0.23, 0.08, 20).translate(0, y, 0), BLUE);
  const fittings = merged(
    solid,
    strut(1), strut(-1), band(0.33), band(-0.33), ring(-0.72), ring(-1.2),
    painted(new CylinderGeometry(0.15, 0.2, 0.82, 20).translate(0, -0.92, 0), WHITE),
    painted(new CylinderGeometry(0.02, 0.02, 0.3, 6).translate(0.3, 0.66, 0), '#c9ccd2'),
    turned([[0.02, 0], [0.26, 0.05], [0.42, 0.16], [0.5, 0.3]], WHITE, 24).translate(0.3, 0.8, 0),
  );
  const lens = new Mesh(new CylinderGeometry(0.13, 0.13, 0.02, 20).translate(0, MUZZLE, 0), new MeshBasicMaterial({ color: '#06122e', fog: false }));
  const glow = createGlow();
  glow.material.color.copy(SHEATH);
  glow.position.y = MUZZLE - 0.05;
  const beam = createBeam();
  beam.position.y = MUZZLE;
  beam.rotation.x = Math.PI;
  beam.scale.set(0.11, 16, 0.11);
  const craft = new Group().add(
    new Mesh(new BoxGeometry(1.4, 1.02, 1), [hull, hull, hull, hull, flagged, flagged]),
    new Mesh(mergeGeometries([wing(1), wing(-1)]), new MeshStandardMaterial({ map: cells, roughness: 0.3, metalness: 0.1 })),
    fittings, lens, glow, beam,
  );

  const earth = new Mesh(new SphereGeometry(EARTH.radius, 64, 32), new MeshBasicMaterial({ map: texture(1024, 512, paintEarth), fog: false }));
  const air = new Mesh(new SphereGeometry(EARTH.radius + 0.55, 64, 32), new MeshBasicMaterial({
    color: '#4f8dff', transparent: true, opacity: 0.6, blending: AdditiveBlending, side: BackSide, depthWrite: false, fog: false,
  }));
  for (const globe of [earth, air]) {
    globe.position.set(...EARTH.at);
    globe.rotation.x = Math.PI / 2; // its poles, where the map is pinched, out of sight
  }

  const orbit = new Group().add(stars(), earth, air, craft);
  Object.assign(orbit.userData, {
    craft,
    charge(k) {
      glow.scale.setScalar(0.001 + 1.5 * k * between(0.85, 1.15));
      lens.material.color.copy(CORE).multiplyScalar(k * k);
    },
    fire(on) {
      beam.visible = on;
      if (on) beam.userData.flicker();
    },
  });
  orbit.userData.charge(0);
  orbit.userData.fire(false);
  return orbit;
}

function stars() {
  const random = seededRandom(57);
  const places = Array.from({ length: 340 }, () => new Vector3().setFromSphericalCoords(50, Math.acos(1 - 1.25 * random()), random() * Math.PI * 2));
  return new Points(
    new BufferGeometry().setFromPoints(places),
    new PointsMaterial({ color: '#dfe8ff', size: 2, sizeAttenuation: false, depthWrite: false, fog: false }),
  );
}

function paintCells(ctx, width, height) {
  ctx.fillStyle = '#c9d6f2';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = BLUE;
  ctx.fillRect(3, 3, width - 6, height - 6);
  ctx.fillStyle = '#1c55d8';
  ctx.fillRect(3, 3, width - 6, (height - 6) / 2);
}

// Sea, land and weather: nobody will find their house on it.
function paintEarth(ctx, width, height) {
  const random = seededRandom(83);
  const sea = ctx.createLinearGradient(0, 0, 0, height);
  sea.addColorStop(0, '#0b2a66');
  sea.addColorStop(0.5, '#1450a8');
  sea.addColorStop(1, '#0b2a66');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, width, height);
  const blob = (x, y, radius, colour, lumps) => {
    ctx.fillStyle = colour;
    for (let n = 0; n < lumps; n++) {
      const angle = random() * Math.PI * 2;
      const far = radius * random();
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(angle) * far, y + Math.sin(angle) * far * 0.6, radius * (0.3 + 0.5 * random()), radius * (0.2 + 0.3 * random()), random() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  for (let n = 0; n < 26; n++) {
    const [x, y, radius] = [random() * width, height * (0.15 + 0.7 * random()), 20 + 60 * random()];
    blob(x, y, radius, random() < 0.5 ? '#3f6b35' : '#8c7a48', 9);
    blob(x, y, radius * 0.5, '#b39a62', 4);
  }
  for (let n = 0; n < 150; n++) {
    blob(random() * width, random() * height, 8 + 30 * random(), `rgba(255,255,255,${0.1 + 0.25 * random()})`, 5);
  }
}

// ---------------------------------------------------------------- the beam

// A column of light standing on the origin, a metre tall and a metre in radius until it is scaled. `userData.flicker()` is asked
// for once a frame.
export function createBeam() {
  const column = new CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.5, 0);
  const light = (colour, opacity, blending) => {
    const mesh = new Mesh(column, new MeshBasicMaterial({ color: colour, transparent: true, opacity, blending, depthWrite: false, side: DoubleSide, fog: false }));
    mesh.renderOrder = OVER_SMOKE;
    return mesh;
  };
  // The blue is laid over what is behind it, not added to it, or a beam through a red cloud would be a pink one.
  const sheath = light(SHEATH, 0.5, NormalBlending);
  const core = light(CORE, 0.9, AdditiveBlending);
  const beam = new Group().add(sheath, core);
  beam.userData.flicker = () => {
    core.scale.x = core.scale.z = 0.36 * between(0.8, 1.1);
    sheath.scale.x = sheath.scale.z = between(0.88, 1.08);
  };
  beam.userData.flicker();
  return beam;
}

// A ball of the same light, facing the camera: the dot that picks the dealer out, and the glare where the beam lands.
export function createFlare() {
  const flare = createGlow();
  flare.material.color.copy(SHEATH);
  flare.renderOrder = OVER_SMOKE;
  return flare;
}
