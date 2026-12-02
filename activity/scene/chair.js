// The chairs round the table: heavy old bar-room chairs, built to take a horse. The seat is centred on the origin
// with its top at 0.645, and the back feet stand at z = -0.31 (the chair is slid and tipped over about them).

import { BoxGeometry, Color, CylinderGeometry, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bent, painted, smooth, turned } from './sculpt.js';

const OAK = new Color('#3a2414');
const WORN = new Color('#6a4628'); // where a century of sitting has polished it
const SEAT_TOP = 0.645;
const BACK_FEET = -0.31;
const BACK_RAKE = 0.07;
const TURNED_SIDES = 6;

const wood = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
const geometry = chairGeometry();

export function createChair() {
  const chair = new Mesh(geometry, wood);
  chair.castShadow = chair.receiveShadow = true;
  return chair;
}

function chairGeometry() {
  return mergeGeometries([
    seat(),
    frontLeg(1), backPost(1), sideStretcher(1),
    frontLeg(-1), backPost(-1), sideStretcher(-1),
    stretcher([-0.29, 0.24, 0.27], [0.29, 0.24, 0.27]),
    stretcher([-0.3, 0.27, BACK_FEET], [0.3, 0.27, BACK_FEET]),
    ...back(),
  ]);
}

// A thick plank, dished a little and worn pale in the middle.
function seat() {
  const plank = new BoxGeometry(0.7, 0.07, 0.68, 4, 1, 4).translate(0, SEAT_TOP - 0.035, 0);
  const dished = bent(plank, (p) => {
    if (p.y > SEAT_TOP - 0.01) p.y -= 0.014 * (1 - (p.x / 0.35) ** 2) * (1 - (p.z / 0.34) ** 2);
  });
  return painted(dished, (colour, p) => {
    const onTop = p.y > SEAT_TOP - 0.03;
    const wear = onTop ? 0.7 * smooth(1 - Math.hypot(p.x / 0.35, p.z / 0.34)) : 0;
    colour.copy(OAK).lerp(WORN, wear);
  });
}

// Turned: a foot, a bead, a long swelling column and a block under the seat.
function frontLeg(side) {
  const leg = turned([[0.031, 0], [0.025, 0.06], [0.034, 0.11], [0.024, 0.2], [0.036, 0.38], [0.033, SEAT_TOP - 0.07]], OAK, TURNED_SIDES);
  return leg.translate(0.29 * side, 0, 0.27);
}

// The back leg runs on up past the seat as a post, raked back, with a turned finial.
function backPost(side) {
  const post = turned([
    [0.03, 0], [0.024, 0.06], [0.033, 0.12], [0.026, 0.3], [0.031, 0.6], [0.027, 1.0], [0.029, 1.42],
    [0.037, 1.465], [0.034, 1.5], [0.022, 1.525], [0.001, 1.532],
  ], (colour, p) => colour.copy(OAK).lerp(WORN, p.y > 1.44 ? 0.6 : 0), TURNED_SIDES);
  return raked(post.translate(0.3 * side, 0, BACK_FEET));
}

function sideStretcher(side) {
  return stretcher([0.29 * side, 0.17, 0.27], [0.3 * side, 0.17, BACK_FEET]);
}

// The back: a broad crest rail worn by hands, a lower rail and three spindles, all open above the seat so the tail
// can hang through.
function back() {
  const parts = [rail(1.39, 0.12, 0.045), rail(1.12, 0.055, 0.04)];
  for (const x of [-0.13, 0, 0.13]) parts.push(stretcher([x, 1.14, BACK_FEET], [x, 1.37, BACK_FEET], 0.014));
  return parts.map(raked);
}

// A rail across the back, worn along its top.
function rail(y, height, depth) {
  return painted(new BoxGeometry(0.6, height, depth).translate(0, y, BACK_FEET), (colour, p) => {
    colour.copy(OAK).lerp(WORN, p.y > y + height * 0.4 ? 0.5 : 0);
  });
}

// A plain round rod from one point to another.
function stretcher(from, to, radius = 0.017) {
  const start = new Vector3(...from);
  const end = new Vector3(...to);
  const rod = new CylinderGeometry(radius, radius, start.distanceTo(end), 6, 1, true);
  rod.rotateX(Math.PI / 2);
  rod.lookAt(end.clone().sub(start));
  return painted(rod.translate(...start.lerp(end, 0.5).toArray()), OAK);
}

// Leans the back over toward -Z, about the back feet.
function raked(part) {
  return bent(part, (p) => {
    p.z -= BACK_RAKE * Math.max(0, p.y - SEAT_TOP);
  });
}
