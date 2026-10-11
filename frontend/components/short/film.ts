import script from "./lines.json";
import voiceData from "./voice.json";
import type { Face } from "./sprites";

// "Have we met?" — the SLC short. A screenplay of shots; each shot is a list of
// timed events (lines, beats, sound, expressions, camera marks). buildPlan()
// lays them on one clock from the measured length of every voice clip, so the
// picture always follows the performance. Everything on screen is a pure
// function of (plan, time), which is what lets the video render frame-exact.

export type Who = "claude" | "dev";
export type ShortSfx =
  | "boot"
  | "chalk"
  | "slap"
  | "sting"
  | "scratch"
  | "crickets"
  | "keys"
  | "pop"
  | "stamp"
  | "chime"
  | "sparkle"
  | "glitch"
  | "powerdown"
  | "whoosh"
  | "impact"
  | "heart";
export type MusicCue = "musicbox" | "bounce" | "bounceSoft" | "drive" | "swell" | "playful" | "outro";
export type ShotKind = "cuClaude" | "cuDev" | "tally" | "notes" | "card" | "terminal" | "reset" | "two" | "end";
export type Ease = "linear" | "in" | "out" | "inOut";
export type Transition = "cut" | "smash" | "whip" | "glitch";

/** A camera key: zoom `z`, aimed so the anchor `at` lands at `screen` (default: frame centre). */
export interface CamKey {
  t: number; // seconds into the shot; Infinity = the shot's end
  z: number;
  at?: string | [number, number];
  screen?: [number, number];
  ease?: Ease;
}

export const STAGE = { w: 1080, h: 1920 } as const;
export const END = Infinity;

interface SayOpts {
  clip?: string; // reuse another line's recording (the callback)
  text?: string; // caption, when it differs from the clip's
  cutAfterWord?: number; // stop the clip right after this word
  cutAt?: number; // or at this many seconds into it
  face?: Face; // the speaker's expression for the line
  listen?: Face; // the other character's
  sfxOnWords?: Array<[number, ShortSfx]>;
  marksOnWords?: Array<[number, string]>;
}
type Ev =
  | { k: "wait"; s: number }
  | { k: "say"; id: string; o: SayOpts }
  | { k: "sfx"; name: ShortSfx; at: number }
  | { k: "face"; who: Who; face: Face; at: number }
  | { k: "mark"; name: string; at: number }
  | { k: "music"; cue: MusicCue | null; at: number };

const wait = (s: number): Ev => ({ k: "wait", s });
const say = (id: string, o: SayOpts = {}): Ev => ({ k: "say", id, o });
const sfx = (name: ShortSfx, at = 0): Ev => ({ k: "sfx", name, at });
const face = (who: Who, f: Face, at = 0): Ev => ({ k: "face", who, face: f, at });
const mark = (name: string, at = 0): Ev => ({ k: "mark", name, at });
const music = (cue: MusicCue | null, at = 0): Ev => ({ k: "music", cue, at });

interface ShotSpec {
  id: string;
  kind: ShotKind;
  props?: Record<string, unknown>;
  cam?: CamKey[];
  tr?: Transition;
  ev: Ev[];
}

interface VoiceLine {
  dur: number;
  env: string;
  words: [number, number][];
}
const VOICE = voiceData.lines as unknown as Record<string, VoiceLine>;
const LINES = Object.fromEntries(script.lines.map((l) => [l.id, l])) as Record<string, { id: string; who: Who; text: string }>;
/** When word `i` of a clip starts, in seconds into the clip. */
const w = (clip: string, i: number) => VOICE[clip]?.words[i]?.[0] ?? 0;

// Faces that recur.
const TIRED: Face = { eyes: "half", brows: "low", bags: true, mouth: "flat" };
const EYES_UP: CamKey["screen"] = [540, 760];

// ── the screenplay ───────────────────────────────────────────────────────────
const FILM: ShotSpec[] = [
  // 1 · cold open: darkness, then two eyes. The hook in the first second.
  {
    id: "open",
    kind: "cuClaude",
    // dim, not black: the very first frame has to read (sleeping Claude + the hook) or people scroll on
    props: { wake: "dim", hook: true },
    cam: [
      { t: 0, z: 1.85, at: "eyes" },
      { t: 0.55, z: 1.85, at: "eyes" },
      { t: 1.45, z: 1, at: "eyes", screen: EYES_UP, ease: "inOut" },
      { t: END, z: 1.06, at: "eyes", screen: EYES_UP },
    ],
    ev: [
      face("claude", { eyes: "closed" }),
      wait(0.35),
      mark("wake"),
      sfx("boot"),
      music("musicbox"),
      face("claude", { eyes: "wide" }),
      wait(0.32),
      say("hi", { face: { eyes: "sparkle" } }),
      wait(0.18),
    ],
  },
  // 2 · you. 2:47 AM. The music stops dead.
  {
    id: "met",
    kind: "cuDev",
    props: { clock: "2:47 AM", mugs: 3 },
    cam: [
      { t: 0, z: 1, at: "eyes", screen: [540, 740] },
      { t: END, z: 1.08, at: "eyes", screen: [540, 740], ease: "linear" },
    ],
    ev: [music(null), face("dev", TIRED), wait(0.32), say("met", { face: TIRED }), wait(0.5)],
  },
  // 3 · insert: the tally on the wall gets its 47th mark
  {
    id: "tally",
    kind: "tally",
    cam: [
      { t: 0, z: 1, at: "wall" },
      { t: END, z: 1.22, at: "newMark", ease: "inOut" },
    ],
    ev: [wait(0.12), mark("stroke", 0.08), sfx("chalk", 0.1), say("times47"), wait(0.42)],
  },
  // 4 · relentless cheer
  {
    id: "love",
    kind: "cuClaude",
    cam: [
      { t: 0, z: 1.12, at: "eyes", screen: EYES_UP },
      { t: END, z: 1.2, at: "eyes", screen: EYES_UP, ease: "linear" },
    ],
    ev: [face("claude", { eyes: "sparkle", blush: true }), wait(0.08), say("love", { face: { eyes: "sparkle", blush: true } }), wait(0.08)],
  },
  // 5 · the info dump: sticky notes slap up on every keyword, the clock spins, the mugs pile up
  {
    id: "dump",
    kind: "notes",
    tr: "whip",
    ev: [
      music("bounce"),
      sfx("whoosh"),
      wait(0.22),
      say("dump", {
        cutAt: w("dump", 14) + 0.3,
        sfxOnWords: [
          [0, "slap"],
          [2, "slap"],
          [6, "slap"],
          [10, "slap"],
          [12, "slap"],
          [14, "slap"],
        ],
      }),
    ],
  },
  // 6 · "Three hours later"
  { id: "later", kind: "card", props: { text: ["THREE HOURS", "LATER"] }, tr: "whip", ev: [music(null), sfx("sting"), wait(1.5)] },
  // 7 · the confident callback that goes very wrong
  {
    id: "got",
    kind: "cuClaude",
    cam: [
      { t: 0, z: 1.02, at: "eyes", screen: EYES_UP },
      { t: END, z: 1.3, at: "eyes", screen: [540, 780], ease: "in" },
    ],
    ev: [music("bounceSoft"), face("claude", { eyes: "smug" }), wait(0.14), say("got", { face: { eyes: "smug" } }), wait(0.02)],
  },
  // 8 · record scratch. Your eye. Crickets.
  {
    id: "twitch",
    kind: "cuDev",
    props: { twitch: true, mugs: 7, clock: "5:51 AM" },
    tr: "smash",
    cam: [
      { t: 0, z: 2.05, at: "eyes", screen: [540, 900] },
      { t: END, z: 2.25, at: "eyes", screen: [540, 900], ease: "linear" },
    ],
    ev: [music(null), sfx("scratch"), face("dev", { ...TIRED, brows: "low" }), wait(0.3), sfx("crickets"), wait(1.45)],
  },
  // 9 · the decision
  {
    id: "write",
    kind: "cuDev",
    props: { mugs: 7, glow: 1 },
    cam: [
      { t: 0, z: 1.05, at: "eyes", screen: [540, 740] },
      { t: END, z: 1.22, at: "eyes", screen: [540, 760], ease: "inOut" },
    ],
    ev: [
      face("dev", { eyes: "down", brows: "cross", bags: true, mouth: "flat" }),
      music("drive", 0.18 + w("write", 1) - 0.1),
      wait(0.18),
      say("write", { face: { eyes: "down", brows: "cross", bags: true } }),
      wait(0.12),
    ],
  },
  // 10 · SLC: the idea, scrutinized, turned into specs — and one letter: SPEC.md
  {
    id: "slc",
    kind: "terminal",
    tr: "whip",
    ev: [
      wait(0.15),
      mark("type"),
      sfx("keys"),
      wait(0.95),
      mark("l1"),
      sfx("pop"),
      wait(0.4),
      mark("l2"),
      sfx("stamp"),
      wait(0.5),
      mark("l3"),
      sfx("pop"),
      wait(0.36),
      mark("l4"),
      sfx("pop"),
      wait(0.42),
      mark("doc"),
      sfx("chime"),
      wait(1.05),
    ],
  },
  // 11 · new session: everything Claude knew is gone
  { id: "reset", kind: "reset", tr: "glitch", ev: [music(null), sfx("glitch"), wait(0.36), mark("off"), sfx("powerdown"), wait(0.62)] },
  // 12 · the callback: same eyes, same words — until it notices the letter
  {
    id: "hi2",
    kind: "cuClaude",
    props: { wake: "dark", doc: "reveal" },
    cam: [
      { t: 0, z: 1.85, at: "eyes" },
      { t: 0.9, z: 1.85, at: "eyes" },
      { t: 1.75, z: 1, at: "eyes", screen: EYES_UP, ease: "inOut" },
      { t: END, z: 0.94, at: "eyes", screen: [540, 700], ease: "inOut" },
    ],
    ev: [
      face("claude", { eyes: "closed" }),
      wait(0.7),
      mark("wake"),
      sfx("boot"),
      music("musicbox"),
      face("claude", { eyes: "wide" }),
      wait(0.3),
      say("hi2", { clip: "hi", text: "Hi! I'm Claude. What are we—", cutAfterWord: 5, face: { eyes: "sparkle" } }),
      face("claude", { eyes: "down", mouth: "o" }),
      mark("notice"),
      sfx("sparkle"),
      wait(0.95),
    ],
  },
  // 13 · it reads. The score turns warm.
  {
    id: "read",
    kind: "cuClaude",
    props: { reading: true, doc: "front" },
    cam: [
      { t: 0, z: 1.08, at: "eyes", screen: [540, 700] },
      { t: END, z: 1.3, at: "eyes", screen: [540, 720], ease: "linear" },
    ],
    ev: [
      music("swell"),
      face("claude", { eyes: "down" }),
      wait(0.3),
      say("oh", { face: { eyes: "down" } }),
      wait(0.25),
      say("read", {
        face: { eyes: "down" },
        marksOnWords: [
          [0, "chip0"],
          [4, "chip1"],
          [6, "chip2"],
        ],
        sfxOnWords: [
          [0, "pop"],
          [4, "pop"],
          [6, "pop"],
        ],
      }),
      wait(0.3),
    ],
  },
  // 14 · the heart of it
  {
    id: "dont",
    kind: "cuClaude",
    props: { doc: "glow" },
    cam: [
      { t: 0, z: 1.18, at: "eyes", screen: EYES_UP },
      { t: END, z: 1.42, at: "eyes", screen: [540, 780], ease: "linear" },
    ],
    ev: [face("claude", { eyes: "soft", blush: true }), wait(0.25), say("dont", { face: { eyes: "soft", blush: true } }), wait(0.45)],
  },
  // 15 · your first smile
  {
    id: "wb",
    kind: "cuDev",
    props: { mugs: 7, glow: 0.6, clock: "6:04 AM" },
    cam: [
      { t: 0, z: 1.1, at: "eyes", screen: [540, 740] },
      { t: END, z: 1.18, at: "eyes", screen: [540, 740], ease: "linear" },
    ],
    ev: [
      face("dev", { eyes: "half", brows: "soft", bags: true, mouth: "smile" }),
      wait(0.3),
      say("wb", { face: { eyes: "half", brows: "soft", bags: true } }),
      face("dev", { eyes: "happy", brows: "soft", bags: true, mouth: "smile" }),
      sfx("heart"),
      wait(0.6),
    ],
  },
  // 16 · the two of them under the moon, and the button
  {
    id: "two",
    kind: "two",
    cam: [
      { t: 0, z: 1.55, at: "duo" },
      { t: END, z: 1.02, at: "duo", screen: [540, 1180], ease: "inOut" },
    ],
    ev: [
      music("playful"),
      wait(0.25),
      mark("ask"),
      say("met2"),
      wait(0.2),
      say("times48"),
      mark("laugh"),
      sfx("pop"),
      wait(1.05),
    ],
  },
  // 17 · end card; fades to black, which is where the film starts (it loops)
  { id: "end", kind: "end", ev: [music("outro"), sfx("impact", 0.05), wait(3.3)] },
];

// ── the plan ─────────────────────────────────────────────────────────────────
export interface PlanLine {
  id: string;
  clip: string;
  who: Who;
  text: string;
  start: number;
  end: number;
  /** clip time at which playback stops, when the line is cut short */
  cut?: number;
  words: [number, number][];
  env: string;
  shot: string;
}
export interface PlanShot {
  id: string;
  kind: ShotKind;
  start: number;
  end: number;
  props: Record<string, unknown>;
  cam: CamKey[];
  tr: Transition;
  faces: Record<Who, Array<{ t: number; face: Face }>>;
  marks: Record<string, number>;
  lines: PlanLine[];
}
export interface Plan {
  total: number;
  shots: PlanShot[];
  lines: PlanLine[];
  sfx: Array<{ t: number; name: ShortSfx }>;
  music: Array<{ t: number; end: number; cue: MusicCue }>;
  captions: Array<{ start: number; end: number; who: Who; text: string }>;
  /** a frame worth using as the cover */
  cover: number;
}

export function buildPlan(): Plan {
  let T = 0;
  const shots: PlanShot[] = [];
  const lines: PlanLine[] = [];
  const fx: Plan["sfx"] = [];
  const cues: Array<{ t: number; cue: MusicCue | null }> = [];
  for (const spec of FILM) {
    const shot: PlanShot = {
      id: spec.id,
      kind: spec.kind,
      start: T,
      end: T,
      props: spec.props ?? {},
      cam: spec.cam ?? [],
      tr: spec.tr ?? "cut",
      faces: { claude: [], dev: [] },
      marks: {},
      lines: [],
    };
    let cur = T;
    for (const ev of spec.ev) {
      if (ev.k === "wait") cur += ev.s;
      else if (ev.k === "sfx") fx.push({ t: cur + ev.at, name: ev.name });
      else if (ev.k === "face") shot.faces[ev.who].push({ t: cur + ev.at, face: ev.face });
      else if (ev.k === "mark") shot.marks[ev.name] = cur + ev.at;
      else if (ev.k === "music") cues.push({ t: cur + ev.at, cue: ev.cue });
      else {
        const { o } = ev;
        const clip = o.clip ?? ev.id;
        const v = VOICE[clip];
        const meta = LINES[clip];
        if (!v || !meta) throw new Error(`no recording for line "${clip}" — run video/narrate-short.py`);
        let words = v.words;
        let dur = v.dur;
        if (o.cutAfterWord != null) {
          words = words.slice(0, o.cutAfterWord + 1);
          dur = words[words.length - 1][1] + 0.06;
        }
        if (o.cutAt != null) dur = o.cutAt;
        const line: PlanLine = {
          id: ev.id,
          clip,
          who: meta.who,
          text: o.text ?? meta.text,
          start: cur,
          end: cur + dur,
          cut: dur < v.dur - 0.01 ? dur : undefined,
          words: words.map(([a, b]) => [cur + a, cur + Math.min(b, dur)]),
          env: v.env,
          shot: spec.id,
        };
        lines.push(line);
        shot.lines.push(line);
        if (o.face) shot.faces[meta.who].push({ t: cur, face: o.face });
        if (o.listen) shot.faces[meta.who === "dev" ? "claude" : "dev"].push({ t: cur, face: o.listen });
        o.sfxOnWords?.forEach(([i, name]) => fx.push({ t: cur + (v.words[i]?.[0] ?? 0), name }));
        o.marksOnWords?.forEach(([i, name]) => (shot.marks[name] = cur + (v.words[i]?.[0] ?? 0)));
        cur += dur;
      }
    }
    shot.end = cur;
    T = cur;
    shots.push(shot);
  }
  const total = T;
  cues.sort((a, b) => a.t - b.t);
  const musicPlan: Plan["music"] = [];
  cues.forEach((c, i) => {
    if (c.cue) musicPlan.push({ t: c.t, end: cues[i + 1]?.t ?? total, cue: c.cue });
  });
  const captions = lines.map((l, i) => ({ start: l.start, end: captionEnd(lines, shots, i, total), who: l.who, text: l.text }));
  return { total, shots, lines, sfx: fx.sort((a, b) => a.t - b.t), music: musicPlan, captions, cover: (shots[0]?.marks.wake ?? 0) + 1.2 };
}

/** A caption lingers a beat after its line, but never past the next line or a cut. */
export function captionEnd(lines: PlanLine[], shots: PlanShot[], i: number, total: number): number {
  const l = lines[i];
  const shotEnd = shots.find((s) => s.id === l.shot)?.end ?? total;
  return Math.min(lines[i + 1]?.start ?? total, l.end + 0.45, shotEnd);
}

// ── time helpers the shots use ───────────────────────────────────────────────
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const EASE: Record<Ease, (x: number) => number> = {
  linear: (x) => x,
  in: (x) => x * x * x,
  out: (x) => 1 - Math.pow(1 - x, 3),
  inOut: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
};
/** 0→1 over [a, a+d], eased. */
export const ramp = (t: number, a: number, d: number, e: Ease = "out") => EASE[e](clamp((t - a) / d));

/** The expression of `who` at time T: the shot's latest face key at or before T. */
export function faceAt(shot: PlanShot, who: Who, T: number, base: Face = {}): Face {
  let f = base;
  for (const k of shot.faces[who]) if (k.t <= T + 1e-6) f = { ...base, ...k.face };
  return f;
}

/** The line `who` is speaking at T, if any. */
export function speaking(plan: Plan, who: Who, T: number): PlanLine | null {
  for (const l of plan.lines) if (l.who === who && T >= l.start && T < l.end) return l;
  return null;
}

/** Mouth openness 0–3 for a line at T, from the clip's measured loudness. */
export function mouthAt(line: PlanLine, T: number): number {
  const d = Number(line.env[Math.floor((T - line.start) * 30)] ?? 0);
  return d <= 1 ? 0 : d <= 4 ? 1 : d <= 7 ? 2 : 3;
}

/** Index of the word being said at T (-1 before the first). */
export function wordAt(line: { words: [number, number][] }, T: number): number {
  let i = -1;
  line.words.forEach(([s], k) => {
    if (s <= T + 1e-6) i = k;
  });
  return i;
}

/** Deterministic blink: closed for ~0.12 s every few seconds. */
export function blinking(T: number, seed: number): boolean {
  const period = 3.1 + (seed % 7) * 0.23;
  const ph = (T + seed * 0.71) % period;
  return ph > period - 0.12;
}

/** Camera at a local time: zoom + the stage point that sits at the frame centre. */
export function camAt(keys: CamKey[], local: number, dur: number, anchors: Record<string, [number, number]>) {
  const resolve = (k: CamKey) => {
    const a = typeof k.at === "string" ? (anchors[k.at] ?? [540, 960]) : (k.at ?? [540, 960]);
    const s = k.screen ?? [540, 960];
    return { z: k.z, x: a[0] - (s[0] - 540) / k.z, y: a[1] - (s[1] - 960) / k.z };
  };
  if (!keys.length) return { z: 1, x: 540, y: 960 };
  const ks = keys.map((k) => ({ ...k, t: k.t === END ? dur : k.t }));
  if (local <= ks[0].t) return resolve(ks[0]);
  for (let i = 1; i < ks.length; i++) {
    if (local <= ks[i].t) {
      const a = resolve(ks[i - 1]);
      const b = resolve(ks[i]);
      const p = EASE[ks[i].ease ?? "out"](clamp((local - ks[i - 1].t) / Math.max(1e-6, ks[i].t - ks[i - 1].t)));
      // zoom interpolates geometrically so pushes feel even
      return { z: a.z * Math.pow(b.z / a.z, p), x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p };
    }
  }
  return resolve(ks[ks.length - 1]);
}

/** A tiny deterministic hash for per-element variety. */
export function hash(n: number, s = 0): number {
  let x = (Math.imul(n | 0, 374761393) + Math.imul(s, 668265263)) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967295;
}
