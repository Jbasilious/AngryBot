// Hats, so you can tell the horses apart from above. Each sits on a horse's poll: origin at the base, +Y up,
// +Z toward the muzzle. Each hat is one mesh, its parts painted in vertex colours.

import {
  BoxGeometry, Color, CylinderGeometry, DoubleSide, Mesh, MeshStandardMaterial, PlaneGeometry, SphereGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bent, painted, turned } from './sculpt.js';
import { loft } from './shape.js';

const cloth = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: DoubleSide });
const silk = new MeshStandardMaterial({ vertexColors: true, roughness: 0.38, side: DoubleSide });
const steel = new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.45, side: DoubleSide });

// One per seat, so no two players at a table match.
export const PLAYER_HATS = [baseballCap, tinyTopHat, fishermanBeanie, cowboyHat, propellerBeanie, vikingHelmet];
export const DEALER_HAT = kippah;

// Six red panels with stitched seams, a button, a banana on the front and a curved bill, green underneath.
function baseballCap() {
  const red = new Color('#a81f1b');
  const seam = new Color('#6e1210');
  const crown = turned([[0.097, -0.012], [0.096, 0.015], [0.088, 0.043], [0.07, 0.067], [0.04, 0.082], [0.001, 0.086]], (colour, p) => {
    colour.copy(red);
    if (near(around(p), Math.PI / 3, 0.09)) colour.copy(seam);
    if (p.y < 0.006 && p.z < -0.05) colour.set('#3a1210');
  }, 24);
  const button = painted(new SphereGeometry(0.013, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.083, 0), '#7a1512');
  const banana = loft([
    { at: [-0.026, 0.036, 0.087], w: 0.004, h: 0.003, color: '#4a3415' },
    { at: [-0.014, 0.03, 0.09], w: 0.008, h: 0.004, color: '#f2c933' },
    { at: [0.006, 0.033, 0.091], w: 0.009, h: 0.004, color: '#f2c933' },
    { at: [0.022, 0.046, 0.087], w: 0.004, h: 0.003, color: '#7b6a1d' },
  ], { radial: 6, steps: 2 });
  const cap = hat(cloth, crown, capBill(0, '#a81f1b'), capBill(-0.004, '#1f4a2c'), button, banana);
  cap.scale.z = 1.08;
  cap.rotation.y = 0.12;
  return cap;
}

// The bill: a curved band from the crown's edge out over the face, drooping at the sides.
function capBill(lift, color) {
  return sheet((u, v) => {
    const a = (u - 0.5) * 2;
    const angle = a * 1.15;
    const inner = [Math.sin(angle) * 0.094, Math.cos(angle) * 0.094];
    const outer = [Math.sin(angle) * 0.108, 0.07 + Math.cos(angle) * 0.13];
    return [
      inner[0] + (outer[0] - inner[0]) * v,
      lift + 0.004 - 0.026 * a * a - 0.012 * v,
      inner[1] + (outer[1] - inner[1]) * v,
    ];
  }, color, 10, 3);
}

// A tiny silk topper worn at an angle, an ace tucked in its band.
function tinyTopHat() {
  const black = new Color('#121214');
  const crown = turned([[0.001, 0.012], [0.05, 0.012], [0.047, 0.05], [0.049, 0.11], [0.054, 0.13], [0.052, 0.134], [0.001, 0.134]], (colour, p) => {
    colour.copy(black);
    if (p.y > 0.014 && p.y < 0.034) colour.set('#5c1420');
  }, 24);
  const flatBrim = turned([[0.048, 0.006], [0.075, 0.003], [0.085, 0.008], [0.087, 0.016], [0.081, 0.017], [0.048, 0.012]], black, 24);
  // Curled up at the sides, the most at the rim.
  const brim = bent(flatBrim, (p) => {
    p.y += 0.022 * (p.x * p.x) / (p.x * p.x + p.z * p.z + 1e-6) * Math.min(1, Math.hypot(p.x, p.z) / 0.087) ** 2;
    p.z *= 1.1;
  });
  const card = painted(new BoxGeometry(0.028, 0.04, 0.002), (colour, p) => {
    colour.set(Math.abs(p.x) + Math.abs(p.y - 0.004) < 0.008 ? '#1a1a1a' : '#f4f1ea');
  }).rotateZ(-0.25).rotateY(Math.PI / 2 + 0.25).translate(0.05, 0.042, 0.008);
  const topper = hat(silk, crown, brim, card);
  topper.rotation.set(-0.05, 0, 0.3);
  topper.position.x = -0.035;
  return topper;
}

// A short ribbed fisherman's watch cap worn high on the head, the cuff turned up.
function fishermanBeanie() {
  const knit = new Color('#1d5d63');
  const plain = turned([
    [0.091, -0.016], [0.096, 0.0], [0.096, 0.032], [0.088, 0.04], [0.084, 0.045], [0.083, 0.066], [0.068, 0.09],
    [0.035, 0.103], [0.001, 0.106],
  ], (colour, p) => {
    colour.copy(knit).multiplyScalar(p.y < 0.04 ? 0.82 : 1);
  }, 32);
  // Ribbed: pushed in and out round the cap, deeper on the cuff.
  const beanie = bent(plain, (p) => {
    const rib = Math.cos(around(p) * 16) * (p.y < 0.075 ? 0.004 : 0.002);
    const scale = 1 + rib / Math.max(0.02, Math.hypot(p.x, p.z));
    p.x *= scale;
    p.z *= scale;
  });
  const knot = painted(new SphereGeometry(0.014, 6, 4).scale(1, 0.6, 1).translate(0, 0.104, 0), knit.clone().multiplyScalar(0.8));
  return hat(cloth, beanie, knot);
}

// A tan cattleman: creased crown, pinched front, a brim rolled up at the sides, a hatband and a silver concho.
function cowboyHat() {
  const felt = new Color('#a87b4a');
  const band = new Color('#3b2414');
  const crownTop = 0.118;
  const flat = turned([
    [0.215, 0.045], [0.2, 0.03], [0.15, 0.012], [0.1, 0.008], [0.092, 0.012],
    [0.091, 0.05], [0.085, 0.1], [0.07, crownTop], [0.03, crownTop + 0.004], [0.001, crownTop - 0.012],
  ], (colour, p) => {
    const r = Math.hypot(p.x, p.z);
    colour.copy(felt);
    if (r < 0.098 && p.y > 0.012 && p.y < 0.034) colour.copy(band);
    if (r > 0.19) colour.multiplyScalar(0.85);
  }, 28);
  const body = bent(flat, (p) => {
    const r = Math.hypot(p.x, p.z);
    if (r > 0.095) p.y += 0.05 * (p.x / 0.215) ** 2 - 0.01;          // the brim rolled up at the sides
    if (p.y > 0.08) p.y -= 0.026 * Math.exp(-((p.x / 0.035) ** 2));  // the crease down the crown
    if (p.y > 0.06 && p.z > 0) p.x *= 1 - 0.18 * Math.min(1, p.z / 0.09); // the pinch at the front
    p.x *= 0.9;
    p.z *= 1.12;
  });
  const concho = painted(new CylinderGeometry(0.01, 0.01, 0.003, 8).rotateZ(Math.PI / 2).translate(0.085, 0.024, 0.02), '#d9d9d2');
  const hatWorn = hat(cloth, body, concho);
  hatWorn.position.y = -0.01;
  hatWorn.rotation.x = -0.08;
  return hatWorn;
}

// A propeller beanie in four colours, the propeller standing on a little stalk.
function propellerBeanie() {
  const gores = [new Color('#c8302a'), new Color('#e8b923'), new Color('#2c62b8'), new Color('#2f8a46')];
  const dome = painted(new SphereGeometry(0.094, 24, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.78, 1.05).translate(0, -0.012, 0), (colour, p) => {
    const gore = Math.floor(((around(p) + Math.PI) / (Math.PI / 2)) % 4);
    colour.copy(gores[gore]);
    if (p.y < -0.005) colour.multiplyScalar(0.8);
  });
  const stalk = painted(new CylinderGeometry(0.005, 0.007, 0.03, 6).translate(0, 0.075, 0), '#d8d4cc');
  const hub = painted(new SphereGeometry(0.01, 8, 6).translate(0, 0.091, 0), '#e8b923');
  const beanie = hat(silk, dome, stalk, hub, propellerBlade(1, '#c8302a'), propellerBlade(-1, '#2c62b8'));
  beanie.rotation.y = 0.5;
  return beanie;
}

function propellerBlade(side, color) {
  const blade = new SphereGeometry(1, 10, 4).scale(0.07, 0.003, 0.017).rotateX(0.35 * side).translate(0.066 * side, 0.092, 0);
  return painted(blade, color);
}

// A Viking's steel helmet: a bronze rim with rivets, bronze bands over the top, and two curling horns.
function vikingHelmet() {
  const iron = new Color('#9a9c9f');
  const bronze = new Color('#9a6a2e');
  const dome = turned([[0.1, -0.02], [0.101, 0.0], [0.098, 0.03], [0.085, 0.065], [0.06, 0.09], [0.03, 0.103], [0.001, 0.106]], (colour, p) => {
    colour.copy(iron);
    if (p.y < 0.016) colour.copy(bronze);
    if (p.y < 0.01 && p.y > -0.01 && near(around(p), Math.PI / 6, 0.09)) colour.set('#e3c27a');
    if (p.y > 0.016 && near(around(p), Math.PI / 2, 0.12)) colour.copy(bronze);
  }, 24);
  return hat(steel, dome, horn(1), horn(-1));
}

function horn(side) {
  return loft([
    { at: [0.085 * side, 0.03, 0], w: 0.03, h: 0.028, color: '#e2d6b8' },
    { at: [0.14 * side, 0.075, 0.015], w: 0.024, h: 0.022, color: '#efe6cf' },
    { at: [0.18 * side, 0.14, 0.04], w: 0.015, h: 0.014, color: '#e0d2b0' },
    { at: [0.175 * side, 0.2, 0.07], w: 0.004, h: 0.004, color: '#4e4232' },
  ], { radial: 10, steps: 3 });
}

// A suede kippah with a woven border, sitting on the crown.
function kippah() {
  const navy = new Color('#1b2550');
  const silver = new Color('#c8ccd6');
  const cap = turned([[0.068, -0.024], [0.066, -0.016], [0.058, -0.004], [0.042, 0.007], [0.022, 0.013], [0.001, 0.015]], (colour, p) => {
    colour.copy(navy);
    if (p.y < -0.009 && p.y > -0.021) colour.copy(near(around(p), Math.PI / 8, 0.1) ? navy : silver);
  }, 32);
  cap.translate(0, 0, -0.012);
  return hat(cloth, cap);
}

// ------------------------------------------------------------------ tools

function hat(material, ...parts) {
  const mesh = new Mesh(mergeGeometries(parts), material);
  mesh.castShadow = true;
  return mesh;
}

// A thin curved sheet: `shape(u, v)` gives the point for u and v from 0 to 1.
function sheet(shape, color, across, along) {
  const geometry = new PlaneGeometry(1, 1, across, along);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    position.setXYZ(i, ...shape(position.getX(i) + 0.5, position.getY(i) + 0.5));
  }
  geometry.computeVertexNormals();
  return painted(geometry, color);
}

// Round the hat from the front (0), positive toward the horse's left.
function around(point) {
  return Math.atan2(point.x, point.z);
}

// Whether `value` lies within `width` of a whole number of `step`s: for seams, bands and rivets.
function near(value, step, width) {
  const offset = ((value % step) + step) % step;
  return Math.min(offset, step - offset) < width;
}
