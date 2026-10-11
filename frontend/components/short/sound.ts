import { Synth, decode, wavBase64 } from "../story/audio";
import type { MusicCue, Plan, ShortSfx } from "./film";

// The short's soundtrack, rendered offline from the plan: a scored film rather
// than a loop. Each music cue is its own gated section, so a joke can cut the
// music dead (and a cut is a cut), the dialogue ducks whatever is playing, and
// a quiet night-air bed keeps the silences from sounding empty. The website
// plays the same render, so the page and the video sound identical.

export const SHORT_VOICE = "/story/short/";
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const DUCK = 0.38;

class ShortSynth extends Synth {
  /** A section bus that opens at t0 and shuts at t1. */
  private gate(t0: number, t1: number, fadeIn = 0.02, fadeOut = 0.05, vol = 1): GainNode {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + fadeIn);
    g.gain.setValueAtTime(vol, Math.max(t0 + fadeIn, t1 - fadeOut));
    g.gain.linearRampToValueAtTime(0, t1);
    g.connect(this.music);
    return g;
  }

  private send(src: AudioNode, amount: number) {
    const s = this.ctx.createGain();
    s.gain.value = amount;
    src.connect(s).connect(this.verb);
  }

  // ── instruments (all routed to a section bus) ──
  private bell(f: number, t: number, vol: number, dest: AudioNode, decay = 1.4) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0004, t + decay);
    [
      [1, 1],
      [2.76, 0.28],
      [5.4, 0.08],
    ].forEach(([mul, amp]) => {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f * mul;
      og.gain.value = amp;
      o.connect(og).connect(g);
      o.start(t);
      o.stop(t + decay + 0.05);
    });
    g.connect(dest);
    this.send(g, 0.5);
  }

  private keysNote(f: number, t: number, vol: number, dest: AudioNode, dur = 1.8) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(2600, t);
    lp.frequency.exponentialRampToValueAtTime(900, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0004, t + dur);
    for (const [type, mul, amp] of [
      ["triangle", 1, 1],
      ["sine", 2, 0.35],
    ] as const) {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = type;
      o.frequency.value = f * mul;
      og.gain.value = amp;
      o.connect(og).connect(lp);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    lp.connect(g).connect(dest);
    this.send(g, 0.35);
  }

  private pizz(f: number, t: number, vol: number, dest: AudioNode, len = 0.2) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    o.type = "triangle";
    o.frequency.value = f;
    lp.type = "lowpass";
    lp.frequency.value = 1900;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0005, t + len);
    o.connect(lp).connect(g).connect(dest);
    this.send(g, 0.12);
    o.start(t);
    o.stop(t + len + 0.03);
  }

  private padNote(f: number, t: number, dur: number, vol: number, dest: AudioNode, attack = 1) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(800, t);
    lp.frequency.linearRampToValueAtTime(1700, t + dur * 0.6);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.setValueAtTime(vol, t + Math.max(attack, dur - 0.6));
    g.gain.linearRampToValueAtTime(0, t + dur);
    for (const det of [-6, 6]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    lp.connect(g).connect(dest);
    this.send(g, 0.6);
  }

  private low(f: number, t: number, dur: number, vol: number, dest: AudioNode) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private hatTo(t: number, vol: number, dest: AudioNode) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.04);
    g.connect(dest);
    this.noiseThrough(t, 0.05, "highpass", 7500, 7500, g);
  }

  private snareTo(t: number, vol: number, dest: AudioNode) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.16);
    g.connect(dest);
    this.send(g, 0.25);
    this.noiseThrough(t, 0.18, "bandpass", 1900, 1500, g, 0.9);
    const o = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    o.frequency.setValueAtTime(200, t);
    o.frequency.exponentialRampToValueAtTime(120, t + 0.08);
    og.gain.setValueAtTime(vol * 0.9, t);
    og.gain.exponentialRampToValueAtTime(0.0005, t + 0.1);
    o.connect(og).connect(dest);
    o.start(t);
    o.stop(t + 0.12);
  }

  private brass(f: number, t: number, dur: number, vol: number, dest: AudioNode, vibrato = 0) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(500, t);
    lp.frequency.linearRampToValueAtTime(1500, t + 0.06);
    lp.frequency.linearRampToValueAtTime(900, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.03);
    g.gain.setValueAtTime(vol, t + dur * 0.7);
    g.gain.linearRampToValueAtTime(0, t + dur);
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    lfo.frequency.value = 5.5;
    lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(vibrato, t + dur * 0.6);
    lfo.connect(lg);
    for (const [type, det] of [
      ["sawtooth", -5],
      ["square", 5],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.detune.value = det;
      lg.connect(o.detune);
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    lfo.start(t);
    lfo.stop(t + dur + 0.05);
    lp.connect(g).connect(dest);
    this.send(g, 0.3);
  }

  // ── the cues ──
  private musicbox(t0: number, t1: number) {
    const bus = this.gate(t0, t1, 0.01, 0.06);
    [53, 57, 60, 64].forEach((n) => this.padNote(mtof(n), t0, Math.max(1, t1 - t0 + 0.4), 0.012, bus, 0.8));
    const motif = [77, 81, 84, 88, 86, 84, 81, 79, 76, 77];
    for (let i = 0, t = t0 + 0.02; t < t1 - 0.05; i++, t += 0.24) this.bell(mtof(motif[i % motif.length]), t, i === 0 ? 0.07 : 0.05, bus);
  }

  private bounce(t0: number, t1: number, soft: boolean) {
    const bus = this.gate(t0, t1, 0.02, 0.03, soft ? 0.75 : 1);
    const chords = [
      { b: 48, n: [60, 64, 67] },
      { b: 45, n: [57, 60, 64] },
      { b: 41, n: [57, 60, 65] },
      { b: 43, n: [55, 59, 62] },
    ];
    const s0 = 60 / 126 / 2;
    const s1 = soft ? s0 : 60 / 156 / 2; // the dump accelerates as the hours fly by
    for (let n = 0, t = t0; t < t1 - 0.02; n++) {
      const c = chords[Math.floor(n / 8) % chords.length];
      const s = n % 8;
      if (!soft && (s === 0 || s === 4)) this.kick(t, 0.26, bus);
      if (!soft && (s === 2 || s === 6)) this.snareTo(t, 0.09, bus);
      if (!soft) this.hatTo(t, s % 2 ? 0.035 : 0.018, bus);
      if (s === 0 || s === 4) this.pizz(mtof(c.b), t, 0.16, bus, 0.24);
      if (s === 3) this.pizz(mtof(c.b + 7), t, 0.1, bus);
      if (s === 6) this.pizz(mtof(c.b + 12), t, 0.1, bus);
      if (s === 2 || s === 6) c.n.forEach((m) => this.pizz(mtof(m), t, soft ? 0.035 : 0.045, bus, 0.14));
      if (!soft && s === 7 && n % 16 === 15) [72, 74, 76].forEach((m, i) => this.bell(mtof(m + 12), t + i * 0.06, 0.03, bus, 0.5));
      const p = (t - t0) / Math.max(0.01, t1 - t0);
      t += s0 + (s1 - s0) * p;
    }
  }

  private drive(t0: number, t1: number) {
    const bus = this.gate(t0, t1, 0.25, 0.04, 2.3);
    const step = 60 / 100 / 2;
    const chords = [
      { b: 45, n: [57, 60, 64, 69] },
      { b: 41, n: [57, 60, 65, 69] },
      { b: 48, n: [55, 60, 64, 67] },
      { b: 43, n: [55, 59, 62, 67] },
    ];
    for (let n = 0, t = t0; t < t1 - 0.02; n++, t += step) {
      const c = chords[Math.floor(n / 8) % chords.length];
      const s = n % 8;
      const late = t - t0 > 1.4;
      if (s === 0) c.n.forEach((m) => this.padNote(mtof(m), t, step * 8 + 0.3, 0.014, bus, 0.25));
      if (s === 0 || s === 5) this.kick(t, 0.3, bus);
      if (s === 2 || s === 6) this.snareTo(t, late ? 0.1 : 0.07, bus);
      this.hatTo(t, s % 2 ? 0.03 : 0.016, bus);
      if (s === 0 || s === 3 || s === 6) this.low(mtof(c.b), t, step * 2.5, 0.14, bus);
      if (late) this.pizz(mtof(c.n[[0, 2, 1, 3, 2, 1, 3, 2][s]] + 12), t, 0.04, bus, 0.18);
    }
    this.burst(t1 - 1.3, 1.3, 0.12, "bandpass", 300, 6000, 2, 0.3);
  }

  private swell(t0: number, t1: number, changes: number[]) {
    const bus = this.gate(t0, t1 + 0.6, 1.4, 0.8);
    const chords = [
      [41, 53, 57, 60, 64],
      [43, 55, 59, 62, 64],
      [45, 57, 60, 64, 71],
      [36, 48, 55, 64, 71, 74],
    ];
    const times = [t0, ...changes].slice(0, 4);
    times.forEach((ct, i) => {
      const next = times[i + 1] ?? t1 + 0.6;
      const vol = 0.012 + i * 0.005;
      chords[i].slice(1).forEach((m) => this.padNote(mtof(m), ct, next - ct + 1.2, vol, bus, i ? 0.6 : 1.4));
      this.low(mtof(chords[i][0]), ct, next - ct + 0.8, 0.09, bus);
      // a slow, open arpeggio on keys
      const up = chords[i].slice(1).map((m) => m + 12);
      for (let k = 0, t = ct + 0.1; t < next - 0.1; k++, t += 0.55) this.keysNote(mtof(up[[0, 2, 1, 3, 2, 4][k % 6] % up.length]), t, 0.03 + i * 0.006, bus);
    });
    // the bloom on "Welcome back"
    const last = times[3] ?? t1;
    [84, 88, 91, 95].forEach((m, i) => this.bell(mtof(m), last + 0.05 + i * 0.09, 0.035, bus, 2.2));
  }

  private playful(t0: number, t1: number) {
    const bus = this.gate(t0, t1, 0.15, 0.05);
    const step = 60 / 116 / 2;
    const chords = [
      { b: 48, n: [64, 67, 72] },
      { b: 41, n: [65, 69, 72] },
    ];
    for (let n = 0, t = t0; t < t1 - 0.02; n++, t += step) {
      const c = chords[Math.floor(n / 8) % 2];
      const s = n % 8;
      if (s === 0 || s === 4) this.pizz(mtof(c.b), t, 0.13, bus, 0.22);
      if (s === 2 || s === 6) c.n.forEach((m) => this.pizz(mtof(m), t, 0.03, bus, 0.14));
      if (s === 7) this.bell(mtof(c.n[2] + 12), t, 0.025, bus, 0.6);
    }
  }

  private outro(t0: number) {
    const bus = this.gate(t0, t0 + 4.2, 0.01, 1.2, 2.2);
    [48, 55, 64, 71, 74].forEach((m) => this.padNote(mtof(m), t0, 4, 0.02, bus, 0.4));
    this.low(mtof(36), t0, 3.6, 0.13, bus);
    [72, 76, 79, 83, 86, 91].forEach((m, i) => this.bell(mtof(m), t0 + 0.12 + i * 0.1, 0.045, bus, 1.8));
  }

  score(plan: Plan) {
    const at = (id: string) => plan.shots.find((s) => s.id === id)?.start;
    const lineAt = (id: string) => plan.lines.find((l) => l.id === id)?.start;
    for (const m of plan.music) {
      const cue: MusicCue = m.cue;
      if (cue === "musicbox") this.musicbox(m.t, m.end);
      else if (cue === "bounce") this.bounce(m.t, m.end, false);
      else if (cue === "bounceSoft") this.bounce(m.t, m.end, true);
      else if (cue === "drive") this.drive(m.t, m.end);
      else if (cue === "swell")
        this.swell(m.t, m.end, [lineAt("read"), at("dont"), at("wb")].filter((x): x is number => x != null));
      else if (cue === "playful") this.playful(m.t, m.end);
      else if (cue === "outro") this.outro(m.t);
    }
  }

  /** Night air under everything, so a silence is a silence and not a dropout. */
  ambience(t0: number, t1: number) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.022, t0 + 0.6);
    g.gain.setValueAtTime(0.022, t1 - 1);
    g.gain.linearRampToValueAtTime(0, t1);
    src.connect(lp).connect(g).connect(this.fx);
    src.start(t0);
    src.stop(t1 + 0.1);
  }

  shortSfx(name: ShortSfx, t: number) {
    switch (name) {
      case "boot":
        this.tone("sine", 520, 1040, t, 0.22, 0.05, 0.3);
        this.tone("sine", 1318.5, 1318.5, t + 0.12, 0.7, 0.03, 0.6);
        this.burst(t - 0.15, 0.35, 0.06, "bandpass", 400, 2400, 1);
        break;
      case "chalk":
        [0, 0.17].forEach((d, i) => {
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0, t + d);
          g.gain.linearRampToValueAtTime(0.16, t + d + 0.02);
          g.gain.linearRampToValueAtTime(0, t + d + 0.15);
          g.connect(this.fx);
          this.noiseThrough(t + d, 0.16, "bandpass", 2600 + i * 300, 3500, g, 5);
          this.tone("sine", 2900 + i * 200, 3500, t + d, 0.13, 0.01);
        });
        break;
      case "slap":
        this.burst(t, 0.07, 0.3, "lowpass", 2200, 380, 0.8, 0.08);
        this.tone("sine", 150, 70, t, 0.09, 0.12);
        break;
      case "sting": {
        const bus = this.ctx.createGain();
        bus.gain.value = 1;
        bus.connect(this.fx);
        this.brass(mtof(55), t + 0.05, 0.24, 0.08, bus);
        this.brass(mtof(54), t + 0.33, 0.24, 0.08, bus);
        this.brass(mtof(53), t + 0.62, 0.95, 0.1, bus, 22);
        this.kick(t + 0.62, 0.5, this.fx);
        this.tone("sine", 70, 45, t + 0.62, 1.1, 0.12, 0.3);
        break;
      }
      case "scratch":
        this.burst(t, 0.13, 0.34, "bandpass", 2600, 700, 3, 0.05);
        this.burst(t + 0.12, 0.15, 0.3, "bandpass", 700, 2300, 3, 0.05);
        this.tone("sawtooth", 320, 90, t, 0.13, 0.025);
        break;
      case "crickets":
        for (let k = 0; k < 6; k++) {
          const base = t + k * 0.27 + (k % 2) * 0.06;
          for (let p = 0; p < 3; p++) this.tone("sine", 4100 + (k % 2) * 300, 4100 + (k % 2) * 300, base + p * 0.034, 0.026, 0.08);
        }
        break;
      case "keys":
        for (let k = 0; k < 11; k++) {
          const at = t + k * 0.075 + (k % 3) * 0.012;
          this.burst(at, 0.03, 0.09, "bandpass", 2400 + (k % 4) * 350, 2400 + (k % 4) * 350, 1.2, 0.03);
          this.tone("sine", 170, 90, at, 0.05, 0.05);
        }
        break;
      case "powerdown":
        this.tone("sine", 900, 50, t, 0.55, 0.06);
        this.burst(t, 0.5, 0.12, "lowpass", 1400, 90, 0.8, 0.3);
        break;
      case "heart":
        this.tone("sine", 1318.5, 1318.5, t, 0.5, 0.03, 0.6);
        this.tone("sine", 1568, 1568, t + 0.1, 0.6, 0.028, 0.6);
        break;
      default:
        this.sfx(name, t);
    }
  }

  /** A line of dialogue: ducks the music, sits in a little room, and can be cut short. */
  line(buf: AudioBuffer, t: number, cut?: number) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = 1;
    src.connect(g);
    g.connect(this.voice);
    this.send(g, 0.07);
    src.start(t);
    const len = cut ?? buf.duration;
    if (cut != null) {
      g.gain.setValueAtTime(1, t + cut - 0.03);
      g.gain.linearRampToValueAtTime(0, t + cut);
      src.stop(t + cut + 0.01);
    }
    const m = this.music.gain;
    m.setTargetAtTime(0.4 * DUCK, Math.max(0, t - 0.05), 0.05);
    m.setTargetAtTime(0.4, t + len + 0.12, 0.22);
  }
}

/** Render the whole soundtrack (score, effects, dialogue) for a plan. */
export async function renderShortAudio(plan: Plan): Promise<AudioBuffer> {
  const SR = 48000;
  const ctx = new OfflineAudioContext(2, Math.ceil((plan.total + 0.3) * SR), SR);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.knee.value = 8;
  comp.ratio.value = 3;
  comp.attack.value = 0.005;
  comp.release.value = 0.2;
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -3;
  lim.knee.value = 0;
  lim.ratio.value = 20;
  lim.attack.value = 0.001;
  lim.release.value = 0.08;
  const master = ctx.createGain();
  master.gain.setValueAtTime(1, 0);
  master.gain.setValueAtTime(1, plan.total - 0.9);
  master.gain.linearRampToValueAtTime(0, plan.total);
  master.connect(comp).connect(lim).connect(ctx.destination);

  const synth = new ShortSynth(ctx, master);
  synth.ambience(0, plan.total);
  synth.score(plan);
  for (const s of plan.sfx) synth.shortSfx(s.name, s.t);

  const clips = [...new Set(plan.lines.map((l) => l.clip))];
  const bufs = new Map<string, AudioBuffer>();
  await Promise.all(
    clips.map(async (c) => {
      const b = await decode(ctx, `${SHORT_VOICE}${c}.mp3`);
      if (b) bufs.set(c, b);
    }),
  );
  for (const l of plan.lines) {
    const b = bufs.get(l.clip);
    if (b) synth.line(b, l.start, l.cut);
  }
  return ctx.startRendering();
}

export async function renderShortWav(plan: Plan): Promise<string> {
  return wavBase64(await renderShortAudio(plan));
}
