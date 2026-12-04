// What a jump is called, and how many points it is worth. A jump is the `air` that ride.js keeps: flip, spin and roll in
// radians (forward and to the right are positive), the grabs, and how it was landed.

const FULL = Math.PI * 2;

// The grab a stick direction picks: [x, y] → name. `hand` is the front or back one. Where it takes the board is in
// rider/poses.js.
const GRABS = {
  '0,0': 'Indy', '0,1': 'Nose', '0,-1': 'Tail',
  '-1,0': 'Stalefish', '1,0': 'Method',
  '-1,1': 'Mute', '1,1': 'Melon', '-1,-1': 'Crail', '1,-1': 'Japan',
};
const GRAB_WORTH = {
  Indy: 300, Mute: 350, Melon: 350, Nose: 400, Tail: 400, Stalefish: 500, Crail: 550, Method: 600, Japan: 650,
};
const TIMES = ['', '', 'Double', 'Triple', 'Quad', 'Quint', 'Sext', 'Sept', 'Oct', 'Nonuple', 'Deca'];
const LANDING_WORTH = { stomped: 1.3, clean: 1, sketchy: 0.6 };

export function grabFor(x, y) {
  return GRABS[`${direction(x)},${direction(y)}`];
}

function direction(amount) {
  return Math.abs(amount) < 0.4 ? 0 : Math.sign(amount);
}

// A jump's rotations, counted the way a judge does: whole flips and rolls, and spins by the half turn.
export function count({ flip, spin, roll }) {
  return {
    flips: Math.round(Math.abs(flip) / FULL),
    rolls: Math.round(Math.abs(roll) / FULL),
    spun: Math.round(Math.abs(spin) / Math.PI) * 180,
  };
}

export function nameTrick(air) {
  const { flips, rolls, spun } = count(air);
  const inverts = flips + rolls;
  const words = [];
  if (air.switch) words.push('Switch');
  if (spun) {
    words.push(air.spin > 0 ? 'Backside' : 'Frontside');
    if (inverts) words.push(times(inverts), offAxis(air, flips, rolls));
    words.push(String(spun));
  } else if (inverts) {
    const parts = [];
    if (flips) parts.push(named(flips, air.flip > 0 ? 'Frontflip' : 'Backflip'));
    if (rolls) parts.push(named(rolls, 'Barrel Roll'));
    words.push(parts.join(' + '));
  }
  const grabs = [...new Set(air.grabs.map(({ name }) => name))];
  if (!spun && !inverts) words.push(grabs.length ? '' : 'Straight Air');
  words.push(grabs.join(' to '));
  return words.filter(Boolean).join(' ');
}

// Spun while going over backward it is a cork, forward a misty, and sideways a rodeo.
function offAxis(air, flips, rolls) {
  if (rolls > flips) return 'Rodeo';
  return air.flip > 0 ? 'Misty' : 'Cork';
}

function named(n, what) {
  return [times(n), what].filter(Boolean).join(' ');
}

function times(n) {
  return TIMES[n] ?? `${n}x`;
}

export function scoreTrick(air) {
  const { flips, rolls, spun } = count(air);
  const halves = spun / 180;
  let turning = halves * 260 + halves * halves * 22;
  turning += flips * 750 + flips * flips * 110;
  turning += rolls * 800 + rolls * rolls * 110;
  turning *= [1, 1, 1.2, 1.4][[flips, rolls, spun].filter(Boolean).length];

  let score = air.highest * 14 + air.distance * 2 + turning;
  const done = new Set();
  for (const { name, seconds } of air.grabs) {
    score += (GRAB_WORTH[name] + 550 * Math.min(seconds, 2.5)) * (done.has(name) ? 0.35 : 1);
    done.add(name);
  }
  if (air.pop > 0.95) score += 600;
  return Math.round((score * LANDING_WORTH[air.landing.name]) / 10) * 10;
}
