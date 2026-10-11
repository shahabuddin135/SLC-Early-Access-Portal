import type { Palette, SpriteDef } from "../story/pixel";

// Close-up portraits for the short, as pixel maps (see ../story/pixel.tsx). Each
// is a base drawing plus small stamps for the parts that act: eyes, brows,
// mouth, blush, eye bags. A face is a combination of stamps, so every
// expression stays on-model and lip-sync is just a mouth swap.

export interface Face {
  eyes?: string;
  /** the viewer's-left eye alone, when it misbehaves (a twitch) */
  eyeL?: string;
  brows?: string;
  mouth?: string;
  blush?: boolean;
  bags?: boolean;
}

type Grid = string[][];
type Glyph = string[];

const grid = (w: number, h: number): Grid => Array.from({ length: h }, () => Array(w).fill("."));
const rows = (g: Grid) => g.map((r) => r.join(""));
function stamp(g: Grid, glyph: Glyph | undefined, x: number, y: number) {
  if (!glyph) return;
  glyph.forEach((line, dy) => {
    for (let dx = 0; dx < line.length; dx++) {
      const ch = line[dx];
      if (ch !== "." && g[y + dy] && x + dx < g[0].length) g[y + dy][x + dx] = ch;
    }
  });
}
const mirror = (glyph: Glyph): Glyph => glyph.map((l) => [...l].reverse().join(""));

// ── Claude Code (the terminal critter), close up ─────────────────────────────
export const CLAWD_W = 44;
export const CLAWD_H = 34;
/** Where things sit on the portrait, in its pixels (shots aim the camera at these). */
export const CLAWD_AT = { eyeL: [11, 8], eyeR: [29, 8], mouth: [20, 17], eyesCenter: [22, 11.5] } as const;

const CLAWD_PAL: Palette = {
  c: "#D97757",
  C: "#EE9F82",
  H: "#F8C6AE",
  B: "#A9513A",
  b: "#C4654A",
  R: "#EA9C93",
  e: "#1A1020",
  w: "#FFF4EC",
  m: "#3B1720",
  t: "#E86A7C",
  p: "#F7A094",
};

function clawdBase(): Grid {
  const g = grid(CLAWD_W, CLAWD_H);
  for (let y = 3; y <= 28; y++)
    for (let x = 4; x <= 39; x++) {
      const corner = ((y === 3 || y === 28) && (x <= 5 || x >= 38)) || ((y === 4 || y === 27) && (x === 4 || x === 39));
      if (corner) continue;
      let c = "c";
      if (y <= 5) c = "C";
      if (y === 3) c = "H";
      if (y >= 25) c = "B";
      if (y > 5 && y < 25 && x <= 5) c = "b";
      if (y > 3 && y < 25 && x >= 38) c = "R";
      g[y][x] = c;
    }
  for (let y = 14; y <= 19; y++)
    for (const x of [0, 1, 2, 3, 40, 41, 42, 43]) g[y][x] = y === 14 ? "C" : y >= 18 ? "B" : x >= 40 ? "R" : "c";
  for (let y = 29; y <= 33; y++)
    for (const lx of [9, 14, 27, 32]) for (let x = lx; x < lx + 3; x++) g[y][x] = y >= 31 ? "B" : "c";
  return g;
}

// eyes: 4×7, anchored at CLAWD_AT.eyeL / eyeR
const CE: Record<string, Glyph> = {
  open: ["....", ".ee.", "eeww", "eeww", "eeee", "eeee", ".ee."],
  wide: [".ee.", "eeee", "eeew", "eeee", "eeee", "eeee", ".ee."],
  sparkle: ["....", ".ee.", "eewe", "ewww", "eewe", "eeee", ".ee."],
  happy: ["....", "....", ".ee.", "e..e", "e..e", "....", "...."],
  closed: ["....", "....", "....", "....", "eeee", "....", "...."],
  smug: ["....", "....", "eeee", "eeew", "eeee", ".ee.", "...."],
  soft: ["....", "....", "eeee", "eeee", "ewee", "eeew", ".ee."],
  down: ["....", "....", ".ee.", "eeww", "eeee", "eeee", ".ee."],
};
// mouth: 4×3, anchored at CLAWD_AT.mouth; "0" is no mouth (the critter's resting face)
const CM: Record<string, Glyph> = {
  "1": ["....", ".mm.", "...."],
  "2": ["mmmm", ".mm.", "...."],
  "3": ["mmmm", "mttm", ".mm."],
  smile: ["m..m", ".mm.", "...."],
  o: [".mm.", "mmmm", ".mm."],
  flat: ["....", "mmmm", "...."],
};

// ── The builder (you), close up ──────────────────────────────────────────────
export const DEV_W = 32;
export const DEV_H = 40;
export const DEV_AT = { eyeL: [9, 17], eyeR: [19, 17], browL: [9, 14], browR: [19, 14], mouth: [12, 24], eyesCenter: [16, 18] } as const;

const DEV_PAL: Palette = {
  o: "#FF5A1F",
  O: "#FF8A50",
  D: "#C7380C",
  q: "#E84A12",
  w: "#FFF3E6",
  h: "#1B1426",
  s: "#C98C5E",
  S: "#A06A41",
  L: "#E7B080",
  e: "#170F22",
  W: "#F4EDE4",
  p: "#1A1020",
  r: "#2A1A16",
  b: "#8E5A4C",
  m: "#5A2620",
  g: "#FFF6EE",
  t: "#C2504A",
  H: "#2A2456",
  J: "#1C1840",
  G: "#4A42A0",
  c: "#FF8A50",
};

const DEV_ROWS = [
  "..........oooooooooooo..........",
  "........ooooooooooooooOO........",
  ".......ooooooooooooooooOO.......",
  "......DooooooooooooooooOOO......",
  ".....DDoooooooooooooooooOOO.....",
  ".....DDooooooooooooooooooOO.....",
  "....DDDoooooooooooooooooooOO....",
  "....DDooooooooooooooooooooOO....",
  "...qqqqqqqqqqqqqqqqqqqqqqqqqq...",
  "...qqqqqqqqqqqwwwwqqqqqqqqqqq...",
  "...DqqqqqqqqqqwwwwqqqqqqqqqqD...",
  "......hhhssssssssssssshhh.......",
  "......hhsssssssssssssssshh......",
  "......hsssssssssssssssssssh.....",
  "......ssssssssssssssssssssL.....",
  "......ssssssssssssssssssssL.....",
  "....ssssssssssssssssssssssssL...",
  "....SsssssssssssssssssssssssL...",
  "....SsssssssssssssssssssssssL...",
  "....ssssssssssssssssssssssssL...",
  ".....ssssssssssLsssssssssssL....",
  "......ssssssssssssssssssssL.....",
  "......sssssssssSSsssssssssL.....",
  "......ssssssssssssssssssssL.....",
  "......SssssssssssssssssssS......",
  ".......SssssssssssssssssS.......",
  "........SSssssssssssssSS........",
  "..........SSSSSSSSSSSS..........",
  "............SSSSSSSS............",
  "........JJJJSSSSSSSSJJJJ........",
  ".....HHHHJJJcJSSSSJcJJJHHHH.....",
  "...HHHHHHHHHcHHHHHHcHHHHHHHHH...",
  "..HHHHHHHHHHcHHHHHHcHHHHHHHHGG..",
  ".HHHHHHHHHHHcHHHHHHcHHHHHHHHHGG.",
  "HHHHHHHHHHHHcHHHHHHcHHHHHHHHHHGG",
  "HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHGG",
  "HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHGG",
  "HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHGG",
  "HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHGG",
  "HHHHHHHHHHHHHHHHHHHHHHHHHHHHHHGG",
];

// eyes: 4×3 at DEV_AT.eyeL / eyeR (the right eye is the mirror image)
const DE: Record<string, Glyph> = {
  open: ["eeee", "WppW", "WppW"],
  half: ["....", "eeee", "WppW"],
  wide: ["eeee", "WppW", "WWWW"],
  closed: ["....", "....", "eeee"],
  happy: ["....", ".ee.", "e..e"],
  down: ["....", "eeee", "WppW"],
};
// brows: 4×3 at DEV_AT.browL / browR; the left glyph is drawn, the right mirrored
const DB: Record<string, Glyph> = {
  flat: ["....", "rrrr", "...."],
  low: ["....", "....", "rrrr"],
  up: ["rrrr", "....", "...."],
  cross: ["rr..", "..rr", "...."],
  soft: ["..rr", "rr..", "...."],
};
// mouth: 8×3 at DEV_AT.mouth
const DM: Record<string, Glyph> = {
  "0": ["..mmmm..", "........", "........"],
  flat: ["..mmmm..", "........", "........"],
  "1": ["..mmmm..", "...mm...", "........"],
  "2": ["..mmmm..", "..mttm..", "...mm..."],
  "3": [".mmmmmm.", "..mttm..", "...mm..."],
  smile: [".m....m.", "..mmmm..", "........"],
  grin: [".mmmmmm.", ".mggggm.", "..mmmm.."],
  frown: ["..mmmm..", ".m....m.", "........"],
  o: ["...mm...", "..m..m..", "...mm..."],
};

// ── assembly (cached: a face is built once, then reused every frame) ─────────
const cache = new Map<string, SpriteDef>();

export function clawdFace(f: Face): SpriteDef {
  const key = `c|${f.eyes}|${f.mouth}|${f.blush ? 1 : 0}`;
  let def = cache.get(key);
  if (!def) {
    const g = clawdBase();
    const eye = CE[f.eyes ?? "open"] ?? CE.open;
    // both eyes share the same highlight side: the light comes from one place
    stamp(g, eye, CLAWD_AT.eyeL[0], CLAWD_AT.eyeL[1]);
    stamp(g, eye, CLAWD_AT.eyeR[0], CLAWD_AT.eyeR[1]);
    if (f.blush) {
      stamp(g, ["p.p.", ".p.p"], 6, 16);
      stamp(g, ["p.p.", ".p.p"], 34, 16);
    }
    stamp(g, CM[f.mouth ?? "0"], CLAWD_AT.mouth[0], CLAWD_AT.mouth[1]);
    def = { pal: CLAWD_PAL, rows: rows(g) };
    cache.set(key, def);
  }
  return def;
}

export function devFace(f: Face): SpriteDef {
  const key = `d|${f.eyes}|${f.eyeL}|${f.brows}|${f.mouth}|${f.bags ? 1 : 0}`;
  let def = cache.get(key);
  if (!def) {
    const g = DEV_ROWS.map((r) => r.split(""));
    const eye = DE[f.eyes ?? "open"] ?? DE.open;
    stamp(g, f.eyeL ? (DE[f.eyeL] ?? eye) : eye, DEV_AT.eyeL[0], DEV_AT.eyeL[1]);
    stamp(g, mirror(eye), DEV_AT.eyeR[0], DEV_AT.eyeR[1]);
    const brow = DB[f.brows ?? "flat"] ?? DB.flat;
    stamp(g, brow, DEV_AT.browL[0], DEV_AT.browL[1]);
    stamp(g, mirror(brow), DEV_AT.browR[0], DEV_AT.browR[1]);
    if (f.bags) {
      stamp(g, ["bbbb"], DEV_AT.eyeL[0], DEV_AT.eyeL[1] + 3);
      stamp(g, ["bbbb"], DEV_AT.eyeR[0], DEV_AT.eyeR[1] + 3);
    }
    stamp(g, DM[f.mouth ?? "flat"] ?? DM.flat, DEV_AT.mouth[0], DEV_AT.mouth[1]);
    def = { pal: DEV_PAL, rows: rows(g) };
    cache.set(key, def);
  }
  return def;
}

// ── wide-shot sprites: the film's small Claude, with a laughing face ─────────
export function clawdSmallHappy(base: SpriteDef): SpriteDef {
  const r = base.rows.slice();
  // its eyes are 2 px wide at columns 10 and 24, rows 4–7: squeeze them shut
  [4, 5, 6, 7].forEach((y) => {
    const s = y === 6 ? "ee" : "cc";
    r[y] = r[y].slice(0, 10) + s + r[y].slice(12, 24) + s + r[y].slice(26);
  });
  return { pal: base.pal, rows: r };
}
