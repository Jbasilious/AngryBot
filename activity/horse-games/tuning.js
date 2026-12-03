// Every number that decides how Horse Games feels, in metres, seconds and radians unless a name says otherwise.

const DEG = Math.PI / 180;

export const GRAVITY = 12.5;
export const STEP = 1 / 120;

export const RIDE = {
  mass: 260,           // against what it ploughs through
  pushOff: 9,          // speed out of the start gate
  friction: 0.018,     // of the weight on the base
  dragUpright: 0.0031, // times speed squared
  dragTucked: 0.0022,
  brake: 9,
  brakeFloor: 14,      // braking never slows a rider below this
  turnSlow: 1.5,       // how fast the board comes round at a standstill, and at `turnFastAt`
  turnFast: 0.62,
  turnFastAt: 50,
  turnEase: 9,
  recentre: 1.1,       // how fast the board swings back to the fall line once nobody steers
  mostHeading: 0.95,
  grip: 5,             // how fast a sideways slide is caught by the edge
  gripKept: 0.8,       // how much of it the edge turns into speed
  gateBoost: 4.5,
  gateBoostSeconds: 0.5,
  finishBrake: 15,
  slowestLip: 32,      // the kicker tows anyone slower, so that nobody lands short of the landing
};

export const POP = {
  loadSeconds: 0.55,
  least: 1.8,
  most: 7,
  sweetSpot: 18,       // metres before the lip in which a release is perfect
  early: 60,           // and by which it has lost its snap
  heldPast: 0.7,       // what a pop is worth when the lip lets go of you first
  spinPower: 0.32,     // how much faster a perfect pop makes every rotation
};

// `wind` is how quickly a rotation builds up to what the stick asks for, `open` how quickly letting go slows it again.
export const AIR = {
  flip: 250 * DEG,
  spin: 335 * DEG,
  roll: 250 * DEG,
  wind: 5.5,
  open: 4.2,
  grabTuck: 1.15,      // a grab balls the horse up, and it turns faster
  bodyCentre: 1.2,     // how far above the board it turns about
  drift: 0.6,          // how strongly it is kept over the landing
  driftFrom: 14,
  upright: 1.3,        // how strongly it levels out by itself when nobody is turning it
  uprightWithin: 70 * DEG,
  spotSeconds: 1.15,   // this long before touching down it spots the landing, if nobody is turning it
  spotPull: 2.5,
  spotWithin: 98 * DEG,
};

export const GRAB = {
  soonest: 0.18,       // after leaving the snow
  counts: 0.25,        // a grab held for less than this is a slap
  lateTilt: 16 * DEG,  // a board still held at touchdown lands this much worse
};

// The most the board may be tilted off the snow, and turned off the way it is going, for each kind of landing, and
// how much of its speed the horse rides away with.
export const LANDINGS = [
  { name: 'stomped', tilt: 13 * DEG, twist: 15 * DEG, keeps: 1 },
  { name: 'clean', tilt: 28 * DEG, twist: 32 * DEG, keeps: 0.94 },
  { name: 'sketchy', tilt: 54 * DEG, twist: 62 * DEG, keeps: 0.72 },
];
// Coming down into the snow more steeply than this is a slam however straight the board is: it means landing short.
export const STEEPEST_LANDING = 37 * DEG;
export const FASTEST_AWAY = 48;

// Going limp, and everything after.
export const RAGDOLL = {
  trips: 6,            // how fast a horse that goes limp on the snow starts to go over
  bounce: 0.34,        // of each weight by itself
  skips: 0.3,          // how much of a knock throws the whole horse up again
  skipsOn: 0.13,       // and how much of its speed over the snow
  skipsMost: 10,
  skipsAbove: 9,       // slower than this it only slides
  skipsAfter: 0.09,    // it crumples for this long first
  skipsEvery: 0.4,
  skipTurns: 6,        // how fast each skip sends it round
  drag: 0.006,         // times speed squared
  flatGrip: 1.3,       // the stadium floor grips this much more than the hill
  fenceKicks: 0.35,    // how much of the speed into the end fence comes back as a flight over it
  stiff: 0.5,          // how soon limbs stop flapping
  whips: 24,           // and the fastest they ever flap
  panic: 190,          // how hard it gallops on nothing
  hurts: 5,            // a knock this hard goes on the bill
  sore: 0.35,          // the same part does not again for this long
  strapsHold: 15,      // a harder knock takes a foot off the board
  boardFlies: 9,
  shoveFlying: 13,
  shoveSliding: 9,
  heft: 14,            // how much heavier it is than its weights say, against what it runs into
  luck: 8,             // how hard it drifts toward the next thing to hit, when nobody steers
  bucks: 3,
  buckLift: 11,
  buckOn: 5,
  buckTurns: 7,
  slowestLip: 36,
  restsAfter: 0.7,     // seconds of lying still
  longest: 30,         // and it is over after this however much it still twitches
  knockedOff: 9,       // riding into something solid faster than this is a crash
};

// What the horse can get up to, most of it taking something: how many seconds that is, how far through it `goesIn`, and for how long after that whatever
// it came in `stays` stuck in the horse. What it does is in habits.js: `adds` is how much of that one dose is worth,
// `takesHold` how quickly it comes on, and then it lasts this long, and takes this long to wear off altogether.
export const DOSES = {
  inject: { seconds: 2, goesIn: 0.6, stays: 5, does: 'fold', adds: 1, takesHold: 1.5, lasts: 25, wearsOff: 8 },
  smoke: { seconds: 2.8, goesIn: 0.3, stays: 16, does: 'mellow', adds: 0.65, takesHold: 1, lasts: 45, wearsOff: 25 },
  malort: { seconds: 3, goesIn: 0.5, stays: 0 },
  twist: { seconds: 2.6, goesIn: 1, stays: 0 },
};

export const CAMERA = { fov: 62, fovFast: 84, fastAt: 55 };
