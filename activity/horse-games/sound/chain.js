// Where every Horse Games sound ends up: one master level, a compressor that only wakes for
// a pile-up, and a ceiling that bends anything over 0.7 under full scale.

const MASTER_LEVEL = 0.6;

export function masterLevel(muted) {
  return muted ? 0 : MASTER_LEVEL;
}

export function createChain(context) {
  const master = new GainNode(context, { gain: MASTER_LEVEL });
  const squeeze = new DynamicsCompressorNode(context, { threshold: -8, knee: 8, ratio: 12, attack: 0.003, release: 0.25 });
  const ceiling = new WaveShaperNode(context, { curve: softCeiling() });
  master.connect(squeeze).connect(ceiling).connect(context.destination);
  const effects = new GainNode(context);
  effects.connect(master);
  return { master, effects };
}

function softCeiling() {
  return Float32Array.from({ length: 1025 }, (_, i) => {
    const x = i / 512 - 1;
    const over = Math.max(0, Math.abs(x) - 0.7);
    return Math.sign(x) * (Math.min(Math.abs(x), 0.7) + 0.28 * Math.tanh(over / 0.28));
  });
}
