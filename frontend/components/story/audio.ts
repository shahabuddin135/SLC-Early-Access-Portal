// The film's sound: a synthesized lofi score that builds with the story, the
// narration (Kokoro clips in /story/voice), and the SFX on every cut, pop and
// stamp. One Synth does the music and effects for both outputs:
//   • live, in the browser, on an AudioContext (sound.*);
//   • offline, for the video, on an OfflineAudioContext (renderSoundtrack),
//     from the cue list the film records while it is rendered frame by frame.
// The page ships no music files. Everything no-ops until ensure() runs inside
// a user gesture (autoplay policy).

export type Sfx =
  | "whoosh"
  | "blipDev"
  | "blipClaude"
  | "pop"
  | "thunk"
  | "chime"
  | "stamp"
  | "glitch"
  | "rise"
  | "tick"
  | "type"
  | "keys"
  | "impact"
  | "riser"
  | "sparkle"
  | "count";

export type Cue =
  | { t: number; sfx: Sfx }
  | { t: number; voice: string }
  | { t: number; energy: 0 | 1 | 2 };

const BPM = 92;
const STEP = 60 / BPM / 2; // eighth notes
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
export const VOICE_BASE = "/story/voice/";

// Eight bars: Fmaj7 · G6 · Em7 · Am9 · Dm9 · Gsus4 · Cmaj9 · Am7
const CHORDS: Array<{ bass: number; notes: number[] }> = [
  { bass: 41, notes: [53, 57, 60, 64] },
  { bass: 43, notes: [55, 59, 62, 64] },
  { bass: 40, notes: [52, 55, 59, 62] },
  { bass: 45, notes: [57, 60, 64, 67, 71] },
  { bass: 38, notes: [50, 53, 57, 60, 64] },
  { bass: 43, notes: [55, 60, 62, 65] },
  { bass: 48, notes: [60, 64, 67, 71, 74] },
  { bass: 45, notes: [57, 60, 64, 67] },
];
const ARP_A = [0, 1, 2, 3, 2, 1, 3, 2];
const ARP_B = [0, 2, 1, 3, 0, 2, 3, 1];

export const MUSIC_LEVEL = 0.4;

export class Synth {
  readonly ctx: BaseAudioContext;
  readonly music: GainNode; // ducked under narration
  readonly musicOn: GainNode; // the user's music toggle
  readonly fx: GainNode;
  readonly voice: GainNode;
  protected verb: ConvolverNode;
  protected echo: DelayNode;
  protected noise: AudioBuffer;

  constructor(ctx: BaseAudioContext, out: AudioNode) {
    this.ctx = ctx;
    this.musicOn = ctx.createGain();
    this.musicOn.gain.value = 1;
    this.musicOn.connect(out);
    this.music = ctx.createGain();
    this.music.gain.value = MUSIC_LEVEL;
    this.music.connect(this.musicOn);
    this.fx = ctx.createGain();
    this.fx.gain.value = 0.55;
    this.fx.connect(out);
    this.voice = ctx.createGain();
    this.voice.gain.value = 1;
    this.voice.connect(out);

    const sr = ctx.sampleRate;
    const len = Math.floor(sr * 2.8);
    const ir = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    this.verb = ctx.createConvolver();
    this.verb.buffer = ir;
    const verbOut = ctx.createGain();
    verbOut.gain.value = 0.3;
    this.verb.connect(verbOut).connect(out);

    this.echo = ctx.createDelay(1.5);
    this.echo.delayTime.value = STEP * 1.5;
    const fb = ctx.createGain();
    fb.gain.value = 0.3;
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 2400;
    this.echo.connect(tone).connect(fb).connect(this.echo);
    tone.connect(this.music);

    this.noise = ctx.createBuffer(1, sr, sr);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }

  // ── music: one eighth-note step at time t ──
  step(step: number, t: number, energy: 0 | 1 | 2) {
    const bar = Math.floor(step / 8) % CHORDS.length;
    const loop = Math.floor(step / (8 * CHORDS.length));
    const s = step % 8;
    const chord = CHORDS[bar];
    const swing = s % 2 ? STEP * 0.12 : 0;
    if (s === 0) {
      chord.notes.forEach((n, i) => this.pad(mtof(n), t, STEP * 8 + 1.2, i));
      this.bass(mtof(chord.bass), t, STEP * 7, energy ? 0.14 : 0.09);
      if (energy) this.kick(t, energy === 2 ? 0.34 : 0.24);
    }
    if (s === 4) {
      if (energy) this.kick(t, energy === 2 ? 0.3 : 0.2);
      this.bass(mtof(chord.bass + 12), t, STEP * 3, energy ? 0.07 : 0.04);
    }
    if (energy === 2 && (s === 2 || s === 6)) this.clap(t, 0.09);
    if (energy && s % 2 === 1) this.hat(t + swing, s === 7 ? 0.04 : 0.026);
    if (energy === 2 && s % 2 === 0) this.hat(t + STEP * 0.5, 0.012);
    const pattern = loop % 2 ? ARP_B : ARP_A;
    const note = chord.notes[pattern[s] % chord.notes.length] + 12;
    if (energy || s % 2 === 0) if (!(bar === 7 && s > 5)) this.pluck(mtof(note), t + swing, energy ? 0.05 : 0.04);
  }

  /** A soft final chord for the end card. */
  ending(t: number) {
    [60, 64, 67, 71, 74].forEach((n, i) => this.pad(mtof(n), t, 4.2, i));
    this.bass(mtof(36), t, 3.5, 0.12);
    [72, 76, 79, 83, 86, 91].forEach((n, i) => this.pluck(mtof(n), t + 0.1 + i * 0.11, 0.05));
  }

  protected pad(f: number, t: number, dur: number, i: number) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(700, t);
    lp.frequency.linearRampToValueAtTime(1500, t + dur * 0.5);
    lp.frequency.linearRampToValueAtTime(800, t + dur);
    lp.Q.value = 0.4;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.045, t + 1.1);
    g.gain.setValueAtTime(0.045, t + Math.max(1.15, dur - 1.2));
    g.gain.linearRampToValueAtTime(0, t + dur);
    for (const det of [-7, 7]) {
      const o = ctx.createOscillator();
      o.type = i % 2 ? "triangle" : "sawtooth";
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
    lp.connect(g);
    g.connect(this.music);
    g.connect(this.verb);
  }

  protected bass(f: number, t: number, dur: number, vol: number) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g).connect(this.music);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  protected pluck(f: number, t: number, vol: number) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    o.type = "triangle";
    o.frequency.value = f;
    lp.type = "lowpass";
    lp.frequency.value = 3200;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0006, t + 0.42);
    o.connect(lp).connect(g);
    g.connect(this.music);
    g.connect(this.echo);
    g.connect(this.verb);
    o.start(t);
    o.stop(t + 0.5);
  }

  protected kick(t: number, vol: number, dest: AudioNode = this.music) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.15);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + 0.3);
  }

  protected clap(t: number, vol: number) {
    const g = this.ctx.createGain();
    g.connect(this.music);
    g.connect(this.verb);
    [0, 0.011, 0.022].forEach((d, k) => {
      g.gain.setValueAtTime(vol, t + d);
      g.gain.exponentialRampToValueAtTime(vol * (k < 2 ? 0.3 : 0.0001), t + d + (k < 2 ? 0.01 : 0.15));
    });
    this.noiseThrough(t, 0.18, "bandpass", 1500, 1500, g, 1.1);
  }

  protected hat(t: number, vol: number) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.045);
    g.connect(this.music);
    this.noiseThrough(t, 0.06, "highpass", 7200, 7200, g);
  }

  protected noiseThrough(t: number, dur: number, type: BiquadFilterType, f0: number, f1: number, dest: AudioNode, q = 0.8) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = type;
    bp.Q.value = q;
    bp.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    src.connect(bp).connect(dest);
    src.start(t, Math.random() * 0.4, dur + 0.05);
  }

  protected tone(type: OscillatorType, f0: number, f1: number, t: number, dur: number, vol: number, verb = 0) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.8);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g).connect(this.fx);
    if (verb) {
      const s = ctx.createGain();
      s.gain.value = verb;
      g.connect(s).connect(this.verb);
    }
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  protected burst(t: number, dur: number, vol: number, type: BiquadFilterType, f0: number, f1: number, q = 0.8, verb = 0.2) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    g.connect(this.fx);
    if (verb) {
      const s = this.ctx.createGain();
      s.gain.value = verb;
      g.connect(s).connect(this.verb);
    }
    this.noiseThrough(t, dur, type, f0, f1, g, q);
  }

  // ── effects ──
  sfx(name: Sfx, t: number) {
    switch (name) {
      case "whoosh":
        this.burst(t, 0.5, 0.24, "bandpass", 280, 2800, 0.8);
        break;
      case "rise":
        this.burst(t, 0.9, 0.12, "bandpass", 180, 1400, 1.2);
        this.tone("sine", 220, 440, t, 0.9, 0.03);
        break;
      case "riser":
        this.burst(t, 1.3, 0.16, "bandpass", 300, 7000, 2.2, 0.3);
        this.tone("sawtooth", 110, 660, t, 1.3, 0.02);
        break;
      case "impact":
        this.kick(t, 0.75, this.fx);
        this.burst(t, 0.9, 0.22, "lowpass", 900, 140, 0.8, 0.5);
        this.tone("sine", 70, 38, t, 1.4, 0.32, 0.3);
        break;
      case "blipDev":
        this.tone("square", 523, 523, t, 0.07, 0.016);
        break;
      case "blipClaude":
        this.tone("triangle", 784, 784, t, 0.09, 0.04);
        break;
      case "pop":
        this.tone("sine", 520, 900, t, 0.12, 0.08);
        break;
      case "tick":
        this.burst(t, 0.03, 0.06, "highpass", 2500, 4000);
        break;
      case "type":
        this.burst(t, 0.025, 0.05, "bandpass", 3800, 3800, 1.4, 0);
        this.tone("square", 1900, 1900, t, 0.012, 0.006);
        break;
      case "keys":
        [0, 0.09].forEach((d) => {
          this.burst(t + d, 0.05, 0.14, "bandpass", 2200, 2200, 1, 0.05);
          this.tone("sine", 160, 90, t + d, 0.08, 0.12);
        });
        break;
      case "count":
        this.tone("square", 1320, 1320, t, 0.03, 0.012);
        break;
      case "thunk":
        this.tone("sine", 170, 55, t, 0.18, 0.18);
        this.burst(t, 0.05, 0.05, "lowpass", 1400, 600);
        break;
      case "stamp":
        this.tone("sine", 95, 38, t, 0.3, 0.32);
        this.burst(t, 0.12, 0.12, "lowpass", 900, 300);
        break;
      case "chime":
        this.tone("sine", 1318.5, 1318.5, t, 0.9, 0.05, 0.6);
        this.tone("sine", 1975.5, 1975.5, t + 0.09, 1.0, 0.045, 0.6);
        break;
      case "sparkle":
        [2093, 2637, 3136, 4186].forEach((f, i) => this.tone("sine", f, f, t + i * 0.06, 0.6, 0.03, 0.7));
        break;
      case "glitch":
        for (let i = 0; i < 4; i++) {
          const at = t + i * 0.055;
          this.tone("square", 140 + ((i * 397) % 900), 140 + ((i * 397) % 900), at, 0.045, 0.035);
        }
        break;
    }
  }

  /** Narration: play a clip at t and duck the score under it. */
  speak(buf: AudioBuffer, t: number): AudioBufferSourceNode {
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.voice);
    src.start(t);
    const g = this.music.gain;
    g.setTargetAtTime(MUSIC_LEVEL * 0.42, Math.max(0, t - 0.06), 0.06);
    g.setTargetAtTime(MUSIC_LEVEL, t + buf.duration + 0.1, 0.25);
    return src;
  }
}

export async function decode(ctx: BaseAudioContext, url: string): Promise<AudioBuffer | null> {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    return await ctx.decodeAudioData(await r.arrayBuffer());
  } catch {
    return null;
  }
}

/** The live player behind the website film. */
class Sound {
  private ctx: AudioContext | null = null;
  private synth: Synth | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private next = 0;
  private step = 0;
  private musicOn = false;
  private fxOn = true;
  private energy: 0 | 1 | 2 = 0;
  private voices = new Map<string, AudioBuffer>();
  private speaking: AudioBufferSourceNode | null = null;
  /** When set, calls are recorded (for the video) instead of played. */
  private rec: { cues: Cue[]; t0: number } | null = null;

  /** Record cues against the page clock from now on (the video renderer). */
  record(): Cue[] {
    this.rec = { cues: [], t0: performance.now() };
    return this.rec.cues;
  }
  private now() {
    return this.rec ? (performance.now() - this.rec.t0) / 1000 : 0;
  }

  /** Create the audio graph. Call from a click/tap handler. */
  ensure(): boolean {
    if (this.rec) return false;
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return true;
    }
    const AC: typeof AudioContext | undefined =
      typeof window === "undefined"
        ? undefined
        : window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return false;
    const ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3;
    comp.connect(ctx.destination);
    this.ctx = ctx;
    this.synth = new Synth(ctx, comp);
    this.synth.musicOn.gain.value = 0;
    return true;
  }

  /** Fetch and decode the narration clips in the background. */
  preload(ids: string[]) {
    const ctx = this.ctx;
    if (!ctx) return;
    ids.forEach((id) => {
      if (this.voices.has(id)) return;
      void decode(ctx, `${VOICE_BASE}${id}.mp3`).then((b) => b && this.voices.set(id, b));
    });
  }

  setMusic(on: boolean) {
    this.musicOn = on;
    const ctx = this.ctx;
    if (!ctx || !this.synth) return;
    const g = this.synth.musicOn.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setTargetAtTime(on ? 1 : 0, ctx.currentTime, on ? 0.5 : 0.2);
    if (on && !this.timer) {
      this.next = ctx.currentTime + 0.08;
      this.timer = setInterval(() => this.tick(), 25);
    } else if (!on && this.timer) {
      const t = this.timer;
      setTimeout(() => {
        if (!this.musicOn) clearInterval(t);
      }, 800);
      this.timer = null;
    }
  }

  setEnergy(e: 0 | 1 | 2) {
    if (this.rec) this.rec.cues.push({ t: this.now(), energy: e });
    this.energy = e;
  }

  setFx(on: boolean) {
    this.fxOn = on;
  }

  /** Play a narration line (if its clip has loaded). */
  voice(id: string) {
    if (this.rec) {
      this.rec.cues.push({ t: this.now(), voice: id });
      return;
    }
    this.stopVoice();
    const ctx = this.ctx;
    const buf = this.voices.get(id);
    if (!ctx || !this.synth || !buf || ctx.state !== "running") return;
    this.speaking = this.synth.speak(buf, ctx.currentTime + 0.01);
  }

  stopVoice() {
    try {
      this.speaking?.stop();
    } catch {
      /* already ended */
    }
    this.speaking = null;
  }

  pause() {
    if (this.ctx && this.ctx.state === "running") void this.ctx.suspend();
  }

  resume() {
    if (this.ctx && this.ctx.state === "suspended") void this.ctx.resume();
  }

  stopAll() {
    this.stopVoice();
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.musicOn = false;
    if (this.ctx && this.synth) this.synth.musicOn.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
  }

  sfx(name: Sfx) {
    if (this.rec) {
      this.rec.cues.push({ t: this.now(), sfx: name });
      return;
    }
    const ctx = this.ctx;
    if (!ctx || !this.synth || !this.fxOn || ctx.state !== "running") return;
    this.synth.sfx(name, ctx.currentTime + 0.005);
  }

  private tick() {
    const ctx = this.ctx;
    if (!ctx || !this.synth || !this.musicOn) return;
    while (this.next < ctx.currentTime + 0.14) {
      this.synth.step(this.step, this.next, this.energy);
      this.next += STEP;
      this.step++;
    }
  }
}

export const sound = new Sound();

// ── offline: the video's soundtrack ──────────────────────────────────────────
export function wavBase64(buf: AudioBuffer): string {
  const sr = buf.sampleRate;
  const ch = buf.numberOfChannels;
  const len = buf.length;
  const out = new DataView(new ArrayBuffer(44 + len * ch * 2));
  const str = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i));
  };
  str(0, "RIFF");
  out.setUint32(4, 36 + len * ch * 2, true);
  str(8, "WAVE");
  str(12, "fmt ");
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, ch, true);
  out.setUint32(24, sr, true);
  out.setUint32(28, sr * ch * 2, true);
  out.setUint16(32, ch * 2, true);
  out.setUint16(34, 16, true);
  str(36, "data");
  out.setUint32(40, len * ch * 2, true);
  const data = Array.from({ length: ch }, (_, c) => buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < len; i++)
    for (let c = 0; c < ch; c++) {
      const v = Math.max(-1, Math.min(1, data[c][i]));
      out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
      o += 2;
    }
  const bytes = new Uint8Array(out.buffer);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** Render the whole soundtrack (score + SFX + narration) from recorded cues; returns a WAV as base64. */
export async function renderSoundtrack({ duration, cues, end }: { duration: number; cues: Cue[]; end: number }): Promise<string> {
  const SR = 48000;
  const ctx = new OfflineAudioContext(2, Math.ceil((duration + 0.2) * SR), SR);
  // a gentle bus compressor, then a brick-wall limiter, so nothing ever clips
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
  master.gain.setValueAtTime(0, 0);
  master.gain.linearRampToValueAtTime(1, 0.4);
  master.gain.setValueAtTime(1, duration - 1.6);
  master.gain.linearRampToValueAtTime(0, duration);
  master.connect(comp).connect(lim).connect(ctx.destination);
  const synth = new Synth(ctx, master);

  // the score: energy follows the recorded scene cues; it resolves on the end card
  const energies = cues.filter((c): c is { t: number; energy: 0 | 1 | 2 } => "energy" in c).sort((a, b) => a.t - b.t);
  let energy: 0 | 1 | 2 = 0;
  let e = 0;
  for (let n = 0, t = 0.05; t < end; n++, t += STEP) {
    while (e < energies.length && energies[e].t <= t + 1e-6) energy = energies[e++].energy;
    synth.step(n, t, energy);
  }
  synth.ending(end);

  const voiceIds = [...new Set(cues.flatMap((c) => ("voice" in c ? [c.voice] : [])))];
  const buffers = new Map<string, AudioBuffer>();
  await Promise.all(
    voiceIds.map(async (id) => {
      const b = await decode(ctx, `${VOICE_BASE}${id}.mp3`);
      if (b) buffers.set(id, b);
    }),
  );
  for (const c of cues) {
    if ("sfx" in c) synth.sfx(c.sfx, c.t);
    else if ("voice" in c) {
      const b = buffers.get(c.voice);
      if (b) synth.speak(b, c.t);
    }
  }
  return wavBase64(await ctx.startRendering());
}
