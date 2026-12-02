// The bananas on the felt: each seat's pile, counted out as bets go down, paid or raked in at the end of the
// round, and thrown in the air for a blackjack.

import { MathUtils, Vector3 } from 'three';
import { effects } from '../settings.js';
import { BANANA, REACTION } from '../tuning.js';
import { BANANAS, countOut, createBanana, pileSlot } from './bananas.js';
import { cue } from './cues.js';
import { DEALER, REACH, SEATS, TABLE, seatAngle, seatPoint } from './layout.js';
import { ease, hop, tween } from './tween.js';

export function createPiles(scene) {
  const piles = Array.from({ length: SEATS }, () => []);

  // Bananas that are not wanted any more fly off (to the dealer when the round is over, back to the
  // player otherwise), and missing ones fly in from the same place.
  function move(state, quick) {
    const paying = state.phase === 'ROUND_OVER';
    state.seats.forEach((player, seat) => {
      const centre = seatPoint(seat, REACH.bet);
      const elsewhere = paying ? DEALER.bank : seatPoint(seat, REACH.bet + 0.45, TABLE.height + 0.35);
      const wanted = countOut(player ? pileAmount(state, player) : 0);

      const staying = [];
      for (const banana of piles[seat]) {
        const match = wanted.indexOf(banana.userData.value);
        if (match < 0) {
          fly(banana, elsewhere, quick, 0).then(() => scene.remove(banana));
        } else {
          wanted.splice(match, 1);
          staying.push(banana);
        }
      }
      for (const value of wanted) {
        const banana = createBanana(value);
        banana.position.copy(elsewhere);
        scene.add(banana);
        staying.push(banana);
      }
      staying.forEach((banana, n) => {
        const slot = pileSlot(n);
        const place = new Vector3(centre.x + slot.x, centre.y + slot.y, centre.z + slot.z);
        if (banana.position.distanceTo(place) < 0.01) return;
        fly(banana, place, quick, n * BANANA.gap, slot.turn + seatAngle(seat)).then(() => quick || cue('bananaLand', n));
      });
      piles[seat] = staying;
    });
  }

  // A fountain of bananas up from a blackjack winner's spot.
  function burst(from) {
    cue('bananasFly');
    for (let i = 0; i < REACTION.burst * effects(); i++) {
      const banana = createBanana(BANANAS[Math.floor(Math.random() * BANANAS.length)].value);
      const angle = Math.random() * Math.PI * 2;
      const reach = 0.3 + Math.random() * 0.9;
      const height = 0.6 + Math.random() * 1.2;
      scene.add(banana);
      tween({
        seconds: 0.9 + Math.random() * 0.5,
        easing: ease.linear,
        update: (k) => {
          banana.position.set(from.x + Math.cos(angle) * reach * k, from.y + height * 4 * k * (1 - k), from.z + Math.sin(angle) * reach * k);
          banana.rotation.set(k * 9, angle, k * 7);
          banana.scale.setScalar(k < 0.8 ? 1 : (1 - k) * 5);
        },
      }).then(() => scene.remove(banana));
    }
  }

  return {
    move,
    burst,
    get bananas() {
      return piles.flat();
    },
  };
}

// What a player's round came to: winnings less stakes.
export function netOf(player) {
  return player.hands.reduce((sum, hand) => sum + (hand.payout ?? 0) - hand.bet, 0);
}

function pileAmount(state, player) {
  if (state.phase === 'BETTING') return player.bet;
  const staked = player.hands.reduce((sum, hand) => sum + hand.bet, 0);
  return state.phase === 'ROUND_OVER' ? staked + netOf(player) : staked;
}

// From wherever it lies, the floor included, to `to`. Off the floor, it rises before it moves across, so it
// comes up clear of the table's edge instead of through it.
function fly(banana, to, quick, delay, turn = banana.rotation.y) {
  const from = banana.position.clone();
  const offTheFloor = from.y < TABLE.height;
  const arc = BANANA.arc + Math.max(0, TABLE.height - from.y);
  return tween({
    seconds: quick ? 0 : BANANA.flight,
    delay: quick ? 0 : delay,
    easing: ease.inOut,
    update: (k) => {
      banana.position.lerpVectors(from, to, offTheFloor ? k * k : k);
      banana.position.y = MathUtils.lerp(from.y, to.y, k) + hop(k, arc);
      banana.rotation.set(0, turn, (1 - k) * Math.PI * 2);
    },
  });
}
