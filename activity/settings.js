// What the player has chosen for themselves, remembered between visits.

const KEY = 'banana-blackjack';

export const settings = {
  muted: false,
  effects: 1,        // 0 to 1: how much the camera shakes and how many bananas fly
  overheated: false, // set while the device says it is running hot; not remembered
  ...remembered(),
};

export function change(name, value) {
  settings[name] = value;
  try {
    localStorage.setItem(KEY, JSON.stringify({ muted: settings.muted, effects: settings.effects }));
  } catch {
    // Storage can be blocked inside Discord. The choice still holds for this visit.
  }
}

// How strong the shake and the particles should be right now.
export function effects() {
  return settings.overheated ? 0 : settings.effects;
}

function remembered() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? {};
  } catch {
    return {};
  }
}
