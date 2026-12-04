// All the horse wears over its coat: blackjack's enormous ski pants, puffed nylon a size far too big, hitched up round the
// belly on a white elastic band, with a white stripe down the outside seam and slumped in rolls over the boots. Modelled on
// the standing horse (see skeleton.js) and tied to its bones.

import { Color } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bent, smooth } from '../../scene/sculpt.js';
import { loft } from '../../scene/shape.js';
import { BACK_SOFT, UP_THE_BACK } from './body.js';
import { LEG, tie } from './skeleton.js';

const TRIM = '#f1eee6';
const BAND = { from: 1.493, slant: 0.2 }; // lower in front, as the rings of the seat are
const onBand = ({ y, z }) => y + BAND.slant * z > BAND.from;

export function pantsGeometry(look) {
  return mergeGeometries([seat(look), pantLeg(look, 1), pantLeg(look, -1)]);
}

// Moves every point in or out of the cloth by `depth(point, angle)`, the angle being the way round from `x`.
function puffed(geometry, x, depth) {
  const normal = geometry.attributes.normal.clone();
  let i = 0;
  return bent(geometry, (point) => {
    const by = depth(point, Math.atan2(point.z, point.x - x));
    point.x += normal.getX(i) * by;
    point.y += normal.getY(i) * by * 0.3;
    point.z += normal.getZ(i) * by;
    i++;
  });
}

function seat({ skiPants: nylon }) {
  const trim = new Color(TRIM);
  const geometry = loft([
    { at: [0, 0.98, 0], w: 0.2, h: 0.2, color: nylon, round: 0.5 },
    { at: [0, 1.1, -0.012], w: 0.365, h: 0.335, color: nylon, square: 0.2 },
    { at: [0, 1.27, -0.02], w: 0.378, h: 0.385, color: nylon, square: 0.14 },
    { at: [0, 1.41, -0.004], w: 0.36, h: 0.402, color: nylon, square: 0.1 },
    { at: [0, 1.5, 0.016], w: 0.336, h: 0.392, color: nylon, square: 0.08 },
    { at: [0, 1.545, 0.024], w: 0.338, h: 0.4, color: nylon, square: 0.08 },
    { at: [0, 1.59, 0.03], w: 0.342, h: 0.406, color: nylon, square: 0.06 },
    { at: [0, 1.596, 0.03], w: 0.324, h: 0.384, color: nylon, round: 0 },
  ], { radial: 80, steps: 4, paint: (colour, { point }) => { if (onBand(point)) colour.copy(trim); } });
  // Gathered into the band, whose elastic is ribbed.
  puffed(geometry, 0, (point, angle) => (onBand(point)
    ? 0.0016 * Math.sin(angle * 48)
    : 0.013 * Math.sin(angle * 17 + 2 * Math.sin(angle * 3)) * smooth((point.y - 1.24) / 0.18) + 0.01 * Math.sin(angle * 5 + point.y * 16)));
  return tie(geometry, UP_THE_BACK, { up: true, soft: BACK_SOFT });
}

// Wide from the hip and round the stifle, in at the hock, then one fat roll after another on top of the boot.
function pantLeg({ skiPants: nylon }, side) {
  const x = LEG.hip[0] * side;
  const trim = new Color(TRIM);
  const geometry = loft([
    { at: [x * 0.8, 1.35, 0], w: 0.13, h: 0.22, color: nylon, round: 0.6 },
    { at: [x, 1.23, -0.005], w: 0.2, h: 0.29, color: nylon },
    { at: [x * 1.06, 1.08, 0], w: 0.215, h: 0.285, color: nylon, square: 0.1 },
    { at: [x * 1.08, 0.935, 0.014], w: 0.202, h: 0.248, color: nylon, square: 0.1 },
    { at: [x * 1.08, 0.8, 0.006], w: 0.178, h: 0.21, color: nylon, square: 0.1 },
    { at: [x * 1.06, 0.66, 0], w: 0.154, h: 0.178, color: nylon, square: 0.1 },
    { at: [x * 1.04, 0.53, 0], w: 0.142, h: 0.166, color: nylon },
    { at: [x * 1.02, 0.43, 0.002], w: 0.152, h: 0.172, color: nylon },
    { at: [x * 1.02, 0.34, 0.006], w: 0.172, h: 0.192, color: nylon },
    { at: [x * 1.02, 0.265, 0.01], w: 0.168, h: 0.188, color: nylon },
    { at: [x * 1.02, 0.235, 0.01], w: 0.14, h: 0.158, color: nylon, round: 0.1 },
  ], {
    radial: 44, steps: 7,
    paint: (colour, { point, sin }) => {
      const outside = (point.x - x) * side > 0 && point.y < 1.33;
      if (outside && Math.abs(sin) < 0.24) colour.copy(trim);
      colour.multiplyScalar(0.82 + 0.18 * smooth((point.y - 0.18) / 0.4));
    },
  });
  puffed(geometry, x, ({ y }, angle) => {
    const rolls = 0.022 * Math.sin(y * 60 + 1.3 * Math.sin(angle * 2 + side)) * smooth((0.5 - y) / 0.14) * smooth((y - 0.23) / 0.03);
    const bent = 0.014 * Math.sin(y * 50 + angle * 2) * (Math.exp(-(((y - 0.96) / 0.12) ** 2)) + 0.7 * Math.exp(-(((y - 0.56) / 0.08) ** 2)));
    const slack = 0.008 * Math.sin(angle * 4 + y * 13 + side) + 0.004 * Math.sin(angle * 9 - y * 31);
    const gathers = 0.009 * Math.sin(angle * 11 + side) * smooth((y - 1.12) / 0.14);
    return rolls + bent + slack + gathers;
  });
  const name = side > 0 ? 'left' : 'right';
  return tie(geometry, [`${name}Thigh`, LEG.knee[1], `${name}Shin`, LEG.hock[1], `${name}Cannon`, 0.19, `${name}Foot`], { soft: [0.14, 0.1, 0.06] });
}
