// The parts every sound is made from. Each takes `out`, the node to play into, and `t`, when to start, so the same
// recipe plays into the live room or into an OfflineAudioContext to be measured.

const SILENT = 0.0001;
const noiseBuffers = new WeakMap();

export function vary(amount) {
  return 1 + (Math.random() * 2 - 1) * amount;
}

export function midiToHz(note) {
  return 440 * 2 ** ((note - 69) / 12);
}

// Rises to `peak` over `attack`, then dies away over `decay`.
export function envelope(context, t, peak, attack, decay) {
  const gain = new GainNode(context, { gain: 0 });
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(SILENT, t + attack + decay);
  gain.gain.setValueAtTime(0, t + attack + decay);
  return gain;
}

export function filter(context, type, frequency, Q = 1) {
  return new BiquadFilterNode(context, { type, frequency, Q });
}

// Two seconds of white noise, made once per context and shared by every sound in it.
export function noiseSource(context) {
  if (!noiseBuffers.has(context)) {
    const buffer = new AudioBuffer({ length: context.sampleRate * 2, sampleRate: context.sampleRate });
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    noiseBuffers.set(context, buffer);
  }
  return new AudioBufferSourceNode(context, { buffer: noiseBuffers.get(context), loop: true });
}

// A burst of filtered noise. `to` sweeps the filter over the burst. Returns how long it lasts.
export function noise(out, t, { type = 'bandpass', freq, to = freq, q = 1, peak = 1, attack = 0.002, decay }) {
  const context = out.context;
  const end = t + attack + decay;
  const source = noiseSource(context);
  const shape = filter(context, type, freq, q);
  shape.frequency.setValueAtTime(freq, t);
  shape.frequency.exponentialRampToValueAtTime(to, end);
  source.connect(shape).connect(envelope(context, t, peak, attack, decay)).connect(out);
  source.start(t, Math.random() * 1.8);
  source.stop(end);
  return attack + decay;
}

// One oscillator, gliding from `freq` to `to` over the note. Returns how long it lasts.
export function tone(out, t, { type = 'sine', freq, to = freq, peak = 1, attack = 0.003, decay, detune = 0 }) {
  const context = out.context;
  const end = t + attack + decay;
  const oscillator = new OscillatorNode(context, { type, frequency: freq, detune });
  oscillator.frequency.setValueAtTime(freq, t);
  oscillator.frequency.exponentialRampToValueAtTime(to, end);
  oscillator.connect(envelope(context, t, peak, attack, decay)).connect(out);
  oscillator.start(t);
  oscillator.stop(end);
  return attack + decay;
}

// Wobbles an AudioParam by `depth` either side of where it is, `rate` times a second, from `t` to `end`.
export function wobble(context, param, t, end, rate, depth) {
  const lfo = new OscillatorNode(context, { frequency: rate });
  const amount = new GainNode(context, { gain: depth });
  lfo.connect(amount).connect(param);
  lfo.start(t);
  lfo.stop(end);
}
