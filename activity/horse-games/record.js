// What is remembered between visits: the horse last ridden, the best jump ever landed, the biggest vet bill, and how many
// runs it has been.

const KEY = 'horse-games';

export const record = { look: 0, best: 0, bestTrick: '', worst: 0, runs: 0, ...remembered() };

export function keep(changes) {
  Object.assign(record, changes);
  try {
    localStorage.setItem(KEY, JSON.stringify(record));
  } catch {
    // Storage can be blocked inside Discord. The record still stands for this visit.
  }
}

function remembered() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
}
