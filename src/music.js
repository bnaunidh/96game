// "Eyes Down" — the HAMMER DOWN mission score. Composed by Claude, 2026-12-17.
//
// D minor, 96 BPM, a 32-bar loop (80 s) in two halves:
//   A  Dm  Bb  Gm  A   Dm  Eb  Gm  Asus→A        (2 bars each)
//   B  Gm  Eb  Bb  A   Dm  Bb  Eb  A
// The pedal D in the drone never moves, so even the "bright" chords sit on
// top of something that will not let go — that is the tension the whole
// mission runs on. Eb over D is the Phrygian half-step; it shows up once per
// half, exactly where the player is most likely to be looking somewhere wrong.
//
// Twelve instruments, all Web Audio, nothing loaded from disk:
//   drone (sub sine + triangle on D), strings pad, piano motif, clock tick,
//   pulse bass, radio static, choir ("aah" through two formants), taiko toms,
//   sub boom, noise riser, brass swells, spiccato high strings.
// Each one sits on its own gain bus. A MOOD is just a row of target levels for
// those buses, and changing mood glides them over a couple of seconds, so the
// score follows the mission without ever cutting:
//   calm    preflight on the pad        drone, pad, piano
//   travel  the transit up the valley   + tick, pulse bass, static
//   hunt    locating, inserting, pickup + choir, taiko, booms, risers
//   hush    the team is walking in      drone, tick and a whisper of pad — 096's
//                                       own sobbing has to be heard over this
//   escape  096 aboard, flying home     everything, brass and high strings too
//   off     096 is screaming            out — the Containment Breach score takes over
//
// A layer whose bus is silent schedules nothing, so the quiet moods cost
// almost no nodes.

const BPM = 96;
const STEP = 60 / BPM / 4; // a 16th
const BARS = 32;

const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);

// pad voicing, bass root, and the piano's line over that chord: [16th within the 2 bars, note, length in 16ths]
const CH = {
  Dm:   { pad: [50, 57, 62, 65], bass: 38, motif: [[0, 74, 6], [6, 77, 2], [8, 76, 8], [16, 69, 12]] },
  Bb:   { pad: [46, 53, 58, 62], bass: 34, motif: [[0, 74, 6], [6, 77, 2], [8, 76, 4], [12, 74, 4], [16, 70, 12]] },
  Gm:   { pad: [43, 55, 58, 62], bass: 31, motif: [[0, 74, 6], [6, 79, 2], [8, 77, 8], [16, 74, 12]] },
  A:    { pad: [45, 52, 57, 61], bass: 33, motif: [[0, 73, 8], [8, 76, 8], [16, 69, 16]] },
  Asus: { pad: [45, 52, 57, 62], bass: 33, motif: [[0, 74, 8], [8, 73, 8], [16, 69, 16]] },
  Eb:   { pad: [51, 55, 58, 63], bass: 39, motif: [[0, 75, 6], [6, 79, 2], [8, 77, 8], [16, 70, 12]] },
};
const ORDER = ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'Eb', 'Gm', 'Asus', 'Gm', 'Eb', 'Bb', 'A', 'Dm', 'Bb', 'Eb', 'A'];

const LAYERS = ['drone', 'pad', 'piano', 'tick', 'bass', 'static', 'choir', 'taiko', 'boom', 'riser', 'brass', 'strings'];
export const MOODS = {
  calm:   { drone: 0.7, pad: 0.7, piano: 0.8 },
  travel: { drone: 0.7, pad: 0.8, piano: 0.7, tick: 0.5, bass: 0.7, static: 0.4 },
  hunt:   { drone: 0.8, pad: 0.9, piano: 0.5, tick: 0.9, bass: 0.9, static: 0.5, choir: 0.7, taiko: 0.8, boom: 1, riser: 0.8 },
  hush:   { drone: 1, pad: 0.45, piano: 0.3, tick: 0.7, static: 0.3 },
  escape: { drone: 0.6, pad: 1, piano: 0.4, tick: 1, bass: 1, static: 0.3, choir: 1, taiko: 1, boom: 1, riser: 1, brass: 1, strings: 1 },
  off:    {},
};

// taiko hits per bar, by how hard the mood is driving
const TAIKO = [[0, 6, 10], [0, 3, 6, 10, 12, 14]];
const STRINGS = [0, 2, 1, 2, 0, 2, 1, 3];

export class Score {
  constructor(ctx, dest) {
    this.ctx = ctx;
    this.mood = 'off';
    this.playing = false;
    this.step = 0; // 16ths since the top of the loop
    this.nextAt = 0;
    this.notes = 0;
    this.staticAt = 0;
    let seed = 96;
    this.rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

    this.out = ctx.createGain();
    this.out.gain.value = 0.9;
    this.out.connect(dest);

    // one hall for the whole score: a convolver fed with a decaying noise burst
    this.hall = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 2.6);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (this.rnd() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    this.hall.buffer = ir;
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.38;
    this.hall.connect(this.wet).connect(this.out);

    this.bus = {};
    for (const k of LAYERS) {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(this.out);
      this.bus[k] = g;
    }
    this.send = (node, amount) => { const s = ctx.createGain(); s.gain.value = amount; node.connect(s).connect(this.hall); };

    const nlen = Math.floor(ctx.sampleRate * 1.5);
    this.noise = ctx.createBuffer(1, nlen, ctx.sampleRate);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nlen; i++) nd[i] = this.rnd() * 2 - 1;
  }

  /** Change mood: every bus glides to its new level. */
  setMood(m, now = this.ctx.currentTime) {
    if (!MOODS[m] || m === this.mood) return;
    const fast = m === 'off';
    this.mood = m;
    for (const k of LAYERS) this.bus[k].gain.setTargetAtTime(MOODS[m][k] || 0, now, fast ? 0.5 : 1.6);
    if (m !== 'off' && !this.playing) this._start(now);
  }

  _start(now) {
    this.playing = true;
    this.nextAt = now + 0.1;
    // the drone runs for the life of the page; its bus does the fading
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 220;
    f.connect(this.bus.drone);
    const lfo = this.ctx.createOscillator(), depth = this.ctx.createGain();
    lfo.frequency.value = 0.07; depth.gain.value = 90;
    lfo.connect(depth).connect(f.frequency); lfo.start(now);
    for (const [type, n, g] of [['sine', 26, 0.05], ['triangle', 38, 0.016], ['sawtooth', 38.06, 0.005]]) {
      const o = this.ctx.createOscillator(), gg = this.ctx.createGain();
      o.type = type; o.frequency.value = hz(n); gg.gain.value = g;
      o.connect(gg).connect(f); o.start(now);
    }
  }

  live(k) { return (MOODS[this.mood][k] || 0) > 0 || this.bus[k].gain.value > 0.01; }

  update(now, dt) {
    if (!this.playing) return;
    if (this.nextAt < now - 0.2) this.nextAt = now + 0.05; // after a pause or a hidden tab: carry on, don't flood
    while (this.nextAt < now + 0.25) {
      this._tick(this.step, this.nextAt);
      this.nextAt += STEP;
      this.step = (this.step + 1) % (BARS * 16);
    }
  }

  _tick(step, t) {
    const bar = Math.floor(step / 16), s = step % 16;
    const ci = Math.floor(bar / 2), cs = (bar % 2) * 16 + s; // chord index, 16th within the chord
    const c = CH[ORDER[ci]];
    const drive = MOODS[this.mood].strings ? 1 : 0;
    if (cs === 0 && this.live('pad')) for (const n of c.pad) this._pad(n, t, 32 * STEP);
    if (cs === 0 && this.live('choir')) for (const n of c.pad.slice(2)) this._choir(n, t, 32 * STEP);
    if (this.live('piano')) for (const [at, n, len] of c.motif) if (at === cs && (bar < 16 || this.rnd() > 0.25)) this._piano(n, t, len * STEP);
    if (this.live('tick') && (s % 2 === 0 || this.mood === 'hunt' || this.mood === 'escape')) this._tick16(t, s % 4 === 0 ? 1 : 0.45);
    if (this.live('bass') && s % 2 === 0) this._bass(c.bass + (drive && s % 4 === 2 ? 12 : 0), t, 1.7 * STEP, s % 8 === 0 ? 1 : 0.7);
    if (this.live('taiko') && TAIKO[drive].includes(s)) this._taiko(t, s === 0 ? 1 : 0.7, s === 0 ? 0 : 3);
    if (this.live('boom') && step % (8 * 16) === 0) this._boom(t);
    if (this.live('riser') && step % (8 * 16) === 7 * 16) this._riser(t, 16 * STEP);
    if (this.live('brass') && (cs === 0 || cs === 20)) for (const n of c.pad.slice(1)) this._brass(n, t, (cs === 0 ? 12 : 8) * STEP);
    if (this.live('strings')) this._spicc(c.pad[1 + STRINGS[s % 8] % 3] + 12, t);
    if (this.live('static') && t > this.staticAt) {
      if (this.staticAt) this._static(t, 0.12 + this.rnd() * 0.3);
      this.staticAt = t + 5 + this.rnd() * 7;
    }
  }

  // ---- instruments ---------------------------------------------------------

  _osc(type, f, t, end, to, det = 0) {
    const o = this.ctx.createOscillator();
    o.type = type; o.frequency.value = f; o.detune.value = det;
    o.connect(to); o.start(t); o.stop(end);
    this.notes++;
    return o;
  }
  _gain(to, v = 0) { const g = this.ctx.createGain(); g.gain.value = v; g.connect(to); return g; }
  _filt(type, f, q, to) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; }
  _noise(t, dur, to, off = 0) { const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.connect(to); s.start(t, off); s.stop(t + dur); this.notes++; return s; }

  _pad(n, t, dur) {
    const g = this._gain(this.bus.pad);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.028, t + 1.6); g.gain.setTargetAtTime(0, t + dur - 0.2, 0.7);
    this.send(g, 0.6);
    const f = this._filt('lowpass', MOODS[this.mood].strings ? 1500 : 850, 0.7, g);
    for (const d of [-9, 0, 9]) this._osc('sawtooth', hz(n), t, t + dur + 2.5, f, d);
  }

  _choir(n, t, dur) {
    const g = this._gain(this.bus.choir);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.12, t + 2); g.gain.setTargetAtTime(0, t + dur - 0.3, 0.8);
    this.send(g, 1);
    // three formants of an open "aah", each a band-pass in parallel
    const ins = [[750, 7, 1], [1150, 9, 0.6], [2600, 12, 0.2]].map(([fq, q, a]) => this._filt('bandpass', fq, q, this._gain(g, a)));
    for (const d of [-12, 0, 11]) {
      const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = d;
      const vib = this.ctx.createOscillator(), vd = this.ctx.createGain(); vib.frequency.value = 4.6 + d * 0.02; vd.gain.value = 7;
      vib.connect(vd).connect(o.detune); vib.start(t); vib.stop(t + dur + 3);
      for (const b of ins) o.connect(b);
      o.start(t); o.stop(t + dur + 3); this.notes++;
    }
  }

  _piano(n, t, dur) {
    const g = this._gain(this.bus.piano);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.11, t + 0.004); g.gain.setTargetAtTime(0.0, t + 0.004, 0.55 + dur * 0.25);
    this.send(g, 0.9);
    const end = t + dur + 3;
    for (const [mul, a] of [[1, 1], [2, 0.42], [3, 0.16], [4.02, 0.09]]) this._osc('sine', hz(n) * mul, t, end, this._gain(g, a));
  }

  _tick16(t, v) {
    const g = this._gain(this.bus.tick);
    g.gain.setValueAtTime(0.1 * v, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.035);
    this._noise(t, 0.04, this._filt('highpass', 7200, 0.7, g), this.rnd());
  }

  _bass(n, t, dur, v) {
    const g = this._gain(this.bus.bass);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.14 * v, t + 0.008); g.gain.setTargetAtTime(0, t + dur * 0.6, 0.05);
    const f = this._filt('lowpass', 420, 4, g);
    f.frequency.setValueAtTime(1100, t); f.frequency.exponentialRampToValueAtTime(260, t + 0.18);
    this._osc('sawtooth', hz(n), t, t + dur + 0.2, f);
    this._osc('square', hz(n + 12), t, t + dur + 0.2, this._gain(f, 0.3));
  }

  _taiko(t, v, detune) {
    const g = this._gain(this.bus.taiko);
    g.gain.setValueAtTime(0.34 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    this.send(g, 0.5);
    const o = this._osc('sine', 95, t, t + 0.75, g);
    o.frequency.setValueAtTime(95 + detune * 6, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.25);
    const ng = this._gain(this.bus.taiko);
    ng.gain.setValueAtTime(0.12 * v, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    this._noise(t, 0.1, this._filt('lowpass', 900, 0.8, ng), this.rnd());
  }

  _boom(t) {
    const g = this._gain(this.bus.boom);
    g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 3.5);
    this.send(g, 0.8);
    const o = this._osc('sine', 60, t, t + 3.6, g);
    o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(30, t + 1.2);
  }

  _riser(t, dur) {
    const g = this._gain(this.bus.riser);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.15, t + dur * 0.97); g.gain.linearRampToValueAtTime(0, t + dur);
    this.send(g, 0.7);
    const f = this._filt('bandpass', 300, 3, g);
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(6000, t + dur);
    const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.loop = true; s.connect(f); s.start(t); s.stop(t + dur); this.notes++;
  }

  _brass(n, t, dur) {
    const g = this._gain(this.bus.brass);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.045, t + 0.25); g.gain.setTargetAtTime(0, t + dur - 0.1, 0.25);
    this.send(g, 0.7);
    const f = this._filt('lowpass', 500, 1.2, g);
    f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(1900, t + 0.3); f.frequency.setTargetAtTime(900, t + 0.3, 0.4);
    for (const d of [-6, 6]) this._osc('sawtooth', hz(n), t, t + dur + 1, f, d);
  }

  _spicc(n, t) {
    const g = this._gain(this.bus.strings);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.13);
    this.send(g, 0.4);
    this._osc('sawtooth', hz(n), t, t + 0.15, this._filt('lowpass', 2600, 1, g));
  }

  _static(t, dur) {
    const g = this._gain(this.bus.static);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.055, t + 0.02); g.gain.setValueAtTime(0.055, t + dur - 0.03); g.gain.linearRampToValueAtTime(0, t + dur);
    // a radio carrier chopped up: band-limited noise gated by a fast square
    const chop = this.ctx.createOscillator(), cd = this.ctx.createGain();
    chop.type = 'square'; chop.frequency.value = 9 + this.rnd() * 30; cd.gain.value = 0.5;
    const gate = this._gain(g, 0.5);
    chop.connect(cd).connect(gate.gain); chop.start(t); chop.stop(t + dur);
    this._noise(t, dur, this._filt('bandpass', 1800 + this.rnd() * 900, 1.4, gate), this.rnd());
  }
}

/** Which mood fits the mission right now. */
export function moodFor(stage, state096, ended) {
  if (state096 === 'panic' || state096 === 'run') return 'off';
  if (ended && state096 !== 'loaded') return 'off';
  return { preflight: 'calm', transit: 'travel', locate: 'hunt', insert: 'hunt', team: 'hush', pickup: 'hunt', rtb: 'escape' }[stage] || 'calm';
}
