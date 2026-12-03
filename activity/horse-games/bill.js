// What a run costs: every knock the horse takes, by what it landed on and how hard, and everything it took with it.

const PARTS = { Skull: 50, Face: 60, Neck: 50, Ribs: 40, Rump: 25, Shoulder: 30, Knee: 45, Hock: 40, Elbow: 20, Hoof: 20 };
const THINGS = { jerry: ['Jerry', 350], malort: ['Malört', 900], ball: ['Beach ball', 60], toilet: ['Portaloo', 1900] };

export function createBill() {
  const bill = {
    total: 0,
    last: null,       // the last thing put on it, as { name, cost }
    downed: {},       // how many of each thing went over
    hit(part, speed) {
      add(part, Math.round((PARTS[part] * speed) / 10) * 10);
    },
    smash(thing) {
      bill.downed[thing] = (bill.downed[thing] ?? 0) + 1;
      add(...THINGS[thing]);
    },
    clear() {
      Object.assign(bill, { total: 0, last: null, downed: {} });
    },
  };
  function add(name, cost) {
    bill.total += cost;
    bill.last = { name, cost };
  }
  return bill;
}
