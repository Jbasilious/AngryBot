// How the horse carries itself, as numbers: where its hips are over the board, how it folds and twists, and where its
// hooves are held. Distances are metres from the middle of the top of the board: x toward the way it is going, y up,
// z toward its toes; hooves are measured from the chest. Angles are radians: `bend` folds at the hips and `curl` in the
// back, `turn` faces the hips and `twist` the shoulders down the hill, `lean` tips it toward its front foot.
// `tweak` turns the board under it: about its length, about up, and about its feet.

export const POSES = {
  ride: {
    hip: [-0.01, 1.12, -0.13], bend: 0.36, curl: 0.22, turn: 0.4, twist: 0.5, lean: 0.02,
    front: [0.5, -0.24, 0.5], back: [-0.48, -0.26, 0.44], jaw: 0.05, tweak: [0, 0, 0],
  },
  tuck: {
    hip: [0.04, 0.8, -0.2], bend: 1.0, curl: 0.42, turn: 0.55, twist: 0.62, lean: 0.12,
    front: [0.65, -0.27, 0.26], back: [-0.26, -0.38, -0.11], jaw: 0, tweak: [0, 0, 0],
  },
  load: {
    hip: [-0.07, 0.73, -0.15], bend: 0.82, curl: 0.3, turn: 0.1, twist: -0.12, lean: -0.1,
    front: [0.29, -0.57, 0.46], back: [-0.73, -0.16, 0.07], jaw: 0.02, tweak: [0, 0, 0],
  },
  brake: {
    hip: [-0.03, 0.93, -0.3], bend: 0.55, curl: 0.2, turn: 0, twist: 0.1, lean: 0,
    front: [0.44, -0.04, 0.54], back: [-0.44, -0.04, 0.54], jaw: 0.12, tweak: [0, 0, 0],
  },
  air: {
    hip: [0, 0.91, -0.08], bend: 0.5, curl: 0.26, turn: 0.3, twist: 0.42, lean: 0,
    front: [0.58, 0.0, 0.5], back: [-0.54, 0.06, 0.42], jaw: 0.35, tweak: [0, 0, 0],
  },
  spin: {
    hip: [0, 0.87, -0.04], bend: 0.4, curl: 0.25, turn: 0.1, twist: 0.3, lean: 0,
    front: [0.26, -0.16, 0.57], back: [-0.26, -0.14, 0.54], jaw: 0.3, tweak: [0, 0, 0],
  },
  flip: {
    hip: [0, 0.74, -0.11], bend: 0.95, curl: 0.5, turn: 0.1, twist: 0.1, lean: 0,
    front: [0.44, -0.49, 0.36], back: [-0.44, -0.49, 0.36], jaw: 0.5, tweak: [0, 0, 0],
  },
  roll: {
    hip: [0, 0.8, -0.03], bend: 0.6, curl: 0.35, turn: 0.2, twist: 0.2, lean: 0.1,
    front: [0.65, 0.22, 0.28], back: [-0.36, -0.41, 0.36], jaw: 0.45, tweak: [0, 0, 0],
  },
  brace: {
    hip: [0.02, 1.21, -0.1], bend: 0.36, curl: 0.16, turn: 0.4, twist: 0.45, lean: 0.06,
    front: [0.6, 0.06, 0.48], back: [-0.58, 0.1, 0.4], jaw: 0.25, tweak: [0, 0, 0],
  },
  stomp: {
    hip: [-0.03, 0.66, -0.18], bend: 0.95, curl: 0.4, turn: 0.3, twist: 0.3, lean: 0,
    front: [0.68, 0.14, 0.33], back: [-0.7, 0.22, 0.23], jaw: 0.55, tweak: [0, 0, 0],
  },
  stoked: {
    hip: [-0.02, 1.22, -0.1], bend: 0.08, curl: -0.06, turn: 0.5, twist: 0.5, lean: -0.04,
    front: [0.39, 0.89, 0.15], back: [-0.52, 0.68, 0.18], jaw: 0.9, tweak: [0, 0, 0],
  },
  wait: {
    hip: [-0.03, 1.2, -0.1], bend: 0.16, curl: 0.12, turn: 0.45, twist: 0.4, lean: -0.02,
    front: [0.4, -0.3, 0.5], back: [-0.42, -0.28, 0.46], jaw: 0.02, tweak: [0, 0, 0],
  },
  // Slouched over soft knees, its arms hanging.
  mellow: {
    hip: [-0.07, 0.97, -0.18], bend: 0.34, curl: 0.8, turn: 0.32, twist: 0.2, lean: -0.1,
    front: [0.35, -0.76, 0.28], back: [-0.38, -0.77, 0.2], jaw: 0.5, tweak: [0, 0, 0],
  },
  // Folded in half at the waist, head and hooves trailing in the snow, and somehow still on its feet.
  folded: {
    hip: [-0.03, 1.19, -0.36], bend: 1.42, curl: 0.78, turn: 0.2, twist: 0.12, lean: 0.06,
    front: [0.31, -0.62, 0.2], back: [-0.36, -0.62, 0.17], jaw: 0.6, tweak: [0, 0, 0],
  },
  // Hips out, for the twist. Its hooves are put where they go in rider.js.
  twist: {
    hip: [0, 1.01, 0.03], bend: -0.1, curl: 0.3, turn: 0.08, twist: 0.1, lean: 0,
    front: [0.39, -0.41, 0.49], back: [-0.39, -0.41, 0.49], jaw: 0.5, tweak: [0, 0, 0],
  },
};

// Where each grab takes hold: with the `front` or `back` hoof, `at` how far along the board (1 the nose) and on which
// edge (1 toe, -1 heel, 0 the tip itself). The other hoof is thrown out for style.
const knees = { bend: 0.92, curl: 0.42, jaw: 0.4 };
export const GRABS = {
  Indy: { hoof: 'back', at: [-0.04, 1], pose: { ...knees, hip: [-0.04, 0.7, -0.09], turn: 0.15, twist: 0.3, lean: -0.05, front: [0.55, 0.57, 0.1], tweak: [0.12, 0, 0] } },
  Mute: { hoof: 'front', at: [0.06, 1], pose: { ...knees, hip: [0.03, 0.7, -0.09], turn: 0, twist: -0.35, lean: 0.05, back: [-0.65, 0.49, -0.03], tweak: [0.1, 0.3, 0] } },
  Melon: { hoof: 'front', at: [0.62, -1], pose: { ...knees, hip: [-0.06, 0.7, 0.14], bend: 0.56, curl: 0.42, turn: 0.75, twist: 0.6, lean: 0.35, back: [-0.6, 0.62, 0.23], tweak: [-0.2, 0, 0] } },
  Stalefish: { hoof: 'back', at: [-0.62, -1], pose: { ...knees, hip: [0.06, 0.7, 0.14], bend: 0.58, curl: 0.44, turn: -0.75, twist: -0.6, lean: -0.35, front: [0.6, 0.62, 0.23], tweak: [-0.2, -0.15, 0] } },
  Method: { hoof: 'front', at: [0.62, -1], pose: { ...knees, hip: [-0.06, 0.66, 0.16], bend: 0.24, curl: 0.14, turn: 0.9, twist: 0.6, lean: 0.85, back: [-0.65, 0.7, 0.18], tweak: [-0.85, 0.35, 0] } },
  Nose: { hoof: 'front', at: [1, 0], pose: { ...knees, hip: [0.16, 0.72, -0.08], turn: 0.4, twist: 0.2, lean: 0.5, back: [-0.68, 0.54, 0.1], tweak: [0, 0, 0.35] } },
  Tail: { hoof: 'back', at: [-1, 0], pose: { ...knees, hip: [-0.16, 0.72, -0.08], turn: -0.3, twist: -0.2, lean: -0.5, front: [0.65, 0.65, 0.1], tweak: [0, 0, -0.35] } },
  Crail: { hoof: 'back', at: [0.78, 1], pose: { ...knees, hip: [0.21, 0.68, -0.12], turn: 0.5, twist: 0.75, lean: 0.35, front: [0.26, 0.74, -0.29], tweak: [0, -0.2, 0.15] } },
  Japan: { hoof: 'front', at: [0.12, 1], pose: { ...knees, hip: [0.05, 0.68, 0.06], bend: 0.44, curl: 0.18, turn: 0.1, twist: -0.3, lean: 0.2, back: [-0.6, 0.74, -0.03], tweak: [-0.75, 0.4, 0] } },
};

const KEYS = Object.keys(POSES.ride);
const WIDTH = KEYS.reduce((sum, key) => sum + (Array.isArray(POSES.ride[key]) ? 3 : 1), 0);

// A pose as a row of numbers, to mix and ease.
export function packed(pose) {
  return Float32Array.from(KEYS.flatMap((key) => pose[key]));
}

export function unpacked(row, pose) {
  let i = 0;
  for (const key of KEYS) {
    if (Array.isArray(pose[key])) for (let axis = 0; axis < 3; axis++) pose[key][axis] = row[i++];
    else pose[key] = row[i++];
  }
  return pose;
}

export function blank() {
  return new Float32Array(WIDTH);
}

export function mix(row, toward, amount) {
  if (amount <= 0) return;
  const k = Math.min(amount, 1);
  for (let i = 0; i < WIDTH; i++) row[i] += (toward[i] - row[i]) * k;
}
