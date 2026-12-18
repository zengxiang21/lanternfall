// Lanternfall: every sound is synthesised here from oscillators and noise,
// so the game ships no audio files and plays its own music. The context is
// only created after the player's first gesture, as browsers require.

const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];

/** The game's small synth: one context, short envelopes, no assets. */
export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.ambience = null;
  }

  /** Create or resume the audio context; call from a click or key press. */
  ensure() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  setEnabled(on) {
    this.enabled = on;
    if (this.master) this.master.gain.value = on ? 0.5 : 0;
  }

  /** One shaped tone: frequency, duration, type, level and a slide. */
  tone(frequency, duration = 0.2, { type = 'sine', gain = 0.2, slide = 0, delay = 0 } = {}) {
    const ctx = this.ctx;
    if (!ctx || !this.enabled) return;
    const at = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, at);
    if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(30, frequency + slide), at + duration);
    amp.gain.setValueAtTime(0.0001, at);
    amp.gain.exponentialRampToValueAtTime(gain, at + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(amp).connect(this.master);
    osc.start(at);
    osc.stop(at + duration + 0.02);
  }

  /** A puff of filtered noise, for whooshes and impacts. */
  noise(duration = 0.18, { gain = 0.15, cutoff = 900, delay = 0 } = {}) {
    const ctx = this.ctx;
    if (!ctx || !this.enabled) return;
    const at = ctx.currentTime + delay;
    const frames = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, cutoff * 0.25), at + duration);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, at);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(filter).connect(amp).connect(this.master);
    source.start(at);
  }

  click() {
    this.tone(520, 0.06, { type: 'triangle', gain: 0.12 });
  }

  hover() {
    this.tone(880, 0.035, { type: 'sine', gain: 0.045 });
  }

  /** Laying a card: a soft snap plus a chime that climbs with the charge. */
  lay(court, charge) {
    this.noise(0.08, { gain: 0.1, cutoff: 1600 });
    const base = 220 + charge * 14;
    this.tone(base, 0.18, { type: 'triangle', gain: 0.1 });
    const colors = { ember: 9, tide: 5, thorn: 3, gale: 7 };
    this.tone(base * 2 ** (colors[court] / 12), 0.22, { type: 'sine', gain: 0.06, delay: 0.02 });
  }

  combo(kind) {
    const notes = { resonance: [0, 4, 7], echo: [0, 7, 12], clash: [0, 1, 6], prism: [0, 4, 7, 11] }[kind] ?? [0, 7];
    notes.forEach((n, i) => this.tone(523.25 * 2 ** (n / 12), 0.28, { type: 'sine', gain: 0.075, delay: i * 0.055 }));
  }

  ward() {
    this.tone(300, 0.3, { type: 'sine', gain: 0.1, slide: 220 });
    this.tone(600, 0.25, { type: 'triangle', gain: 0.05, delay: 0.05 });
  }

  draw() {
    this.noise(0.06, { gain: 0.05, cutoff: 2400 });
  }

  /** A strike: the deeper the wound, the lower and longer the boom. */
  strike(damage) {
    const weight = Math.min(1, damage / 16);
    this.noise(0.28 + weight * 0.2, { gain: 0.18 + weight * 0.1, cutoff: 500 });
    this.tone(90 - weight * 30, 0.4 + weight * 0.2, { type: 'sawtooth', gain: 0.1, slide: -40 });
    this.tone(220, 0.2, { type: 'triangle', gain: 0.06 });
  }

  turn() {
    this.tone(392, 0.18, { type: 'sine', gain: 0.05 });
    this.tone(523.25, 0.22, { type: 'sine', gain: 0.05, delay: 0.08 });
  }

  win() {
    [0, 4, 7, 12, 16, 19].forEach((n, i) => this.tone(392 * 2 ** (n / 12), 0.6, { type: 'triangle', gain: 0.08, delay: i * 0.13 }));
  }

  lose() {
    [12, 7, 3, 0].forEach((n, i) => this.tone(196 * 2 ** (n / 12), 0.7, { type: 'sine', gain: 0.08, delay: i * 0.18 }));
  }

  /** A slow, quiet drone under the table, started once. */
  startAmbience() {
    const ctx = this.ensure();
    if (!ctx || this.ambience) return;
    const drone = ctx.createOscillator();
    const fifth = ctx.createOscillator();
    const amp = ctx.createGain();
    drone.type = 'sine';
    fifth.type = 'sine';
    drone.frequency.value = 55;
    fifth.frequency.value = 82.5;
    amp.gain.value = 0.02;
    drone.connect(amp);
    fifth.connect(amp);
    amp.connect(this.master);
    drone.start();
    fifth.start();
    this.ambience = { drone, fifth, amp };
  }
}

/** The pentatonic ladder, exported for scenes that want a note by index. */
export function scaleNote(index) {
  const octave = Math.floor(index / SCALE.length);
  return 261.63 * 2 ** ((SCALE[index % SCALE.length] + octave * 12) / 12);
}
