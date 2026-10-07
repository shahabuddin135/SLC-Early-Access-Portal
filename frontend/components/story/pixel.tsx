import { memo, type CSSProperties, type ReactElement } from "react";

// Pixel art as ASCII maps: one character per pixel, "." is transparent, every
// other character is a palette key. Rendered as SVG rects with horizontal runs
// merged, so a 30×40 sprite is ~150 rects instead of 1,200.

export type Palette = Record<string, string>;
export interface SpriteDef {
  rows: string[];
  pal: Palette;
}

export const Pixels = memo(function Pixels({
  rows,
  pal,
  x = 0,
  y = 0,
  className,
}: {
  rows: string[];
  pal: Palette;
  x?: number;
  y?: number;
  className?: string;
}) {
  const rects: ReactElement[] = [];
  for (let ry = 0; ry < rows.length; ry++) {
    const row = rows[ry];
    let rx = 0;
    while (rx < row.length) {
      const ch = row[rx];
      if (ch === "." || ch === " " || !pal[ch]) {
        rx++;
        continue;
      }
      let run = 1;
      while (rx + run < row.length && row[rx + run] === ch) run++;
      rects.push(<rect key={`${ry}.${rx}`} x={x + rx} y={y + ry} width={run} height={1} fill={pal[ch]} />);
      rx += run;
    }
  }
  return <g className={className}>{rects}</g>;
});

export function spriteSize(def: SpriteDef) {
  return { w: Math.max(...def.rows.map((r) => r.length)), h: def.rows.length };
}

/** A standalone sprite: an <svg> sized at `px` CSS units per pixel. */
export function Sprite({
  def,
  px,
  className,
  style,
  children,
  label,
}: {
  def: SpriteDef;
  px: number;
  className?: string;
  style?: CSSProperties;
  children?: React.ReactNode;
  label?: string;
}) {
  const { w, h } = spriteSize(def);
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={w * px}
      height={h * px}
      shapeRendering="crispEdges"
      className={className}
      style={style}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <Pixels rows={def.rows} pal={def.pal} />
      {children}
    </svg>
  );
}

// ── The builder ──────────────────────────────────────────────────────────────
// Sitting on the parapet, laptop on lap, lit by its screen. Orange beanie with
// the </> patch is a nod to the SLC mascot.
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
  g: "#FFFFFF",
  m: "#7B3A2C",
  H: "#2A2456",
  J: "#1C1840",
  G: "#4A42A0",
  c: "#FF8A50",
  a: "#E9ECF5",
  l: "#C6CBDA",
  b: "#8E95AE",
  x: "#FF6B33",
  X: "#FFE1CC",
  p: "#2F4280",
  P: "#22305E",
  t: "#EEE7DB",
  r: "#FF5A1F",
};

export const DEV_SIT: SpriteDef = {
  pal: DEV_PAL,
  rows: [
    "...........oooooooo...........",
    ".........oooooooooOOo.........",
    "........ooooooooooOOOo........",
    ".......DoooooooooooOOOo.......",
    ".......DDooooooooooooOo.......",
    ".......DDoooooooooooooo.......",
    "......qqqqqqqqqqqqqqqqqq......",
    "......qqqqqqqwwwqqqqqqqq......",
    "......DqqqqqqqqqqqqqqqqD......",
    ".......hssssssssssssssh.......",
    ".......hssssssssssssssh.......",
    ".......hssegssssssegssh.......",
    "........sseesssssseess........",
    "........sLssssssssssLs........",
    "........sssssmssmsssss........",
    "........SsssssmmsssssS........",
    ".........SSssssssssSS.........",
    "...........JJSSSSJJ...........",
    "......HHHHHJcJJJJcJHHHGG......",
    ".....HHHHHHHcHHHHcHHHHHGG.....",
    ".....HHHaaaaaaaaaaaaaaHGG.....",
    ".....JHHllllllllllllllHHG.....",
    ".....JHHllllllllllllllHHG.....",
    ".....JHHllllllxxllllllHHG.....",
    ".....JHHlllllxXXxlllllHHG.....",
    ".....JHHllllllxxllllllHHG.....",
    ".....JHHllllllllllllllHHG.....",
    ".....JJHbbbbbbbbbbbbbbHHG.....",
    "......JLbbbbbbbbbbbbbbLG......",
    ".......aaaaaaaaaaaaaaaa.......",
    ".......PppppppPPppppppP.......",
    "........PppppP..PppppP........",
    "........PppppP..PppppP........",
    "........PppppP..PppppP........",
    "........PppppP..PppppP........",
    ".........PpppP..PpppP.........",
    "........tttttt..tttttt........",
    ".......ttttttt..ttttttt.......",
    ".......rrrrrrr..rrrrrrr.......",
  ],
};

/** Eyelids for the sitting builder — toggled by CSS for a blink. */
export const DEV_SIT_BLINK: SpriteDef = {
  pal: DEV_PAL,
  rows: [
    ...Array(11).fill(""),
    "..........ss......ss..........",
    "..........ee......ee..........",
  ],
};

export const DEV_FACE: SpriteDef = {
  pal: DEV_PAL,
  rows: [
    "......oooooooo......",
    "....ooooooooooOo....",
    "...DooooooooooOOo...",
    "...DDoooooooooOOo...",
    "..qqqqqqqqqqqqqqqq..",
    "..qqqqqqqwwqqqqqqq..",
    "..DqqqqqqqqqqqqqqD..",
    "...hssssssssssssh...",
    "...hssssssssssssh...",
    "...hsegssssssegsh...",
    "....seessssssees....",
    "....sLssssssssLs....",
    "....ssssmssmssss....",
    "....SssssmmssssS....",
    ".....SSssssssSS.....",
    "......JJSSSSJJ......",
    "..HHHHHJcJJcJHHHGG..",
    ".HHHHHHHcHHcHHHHHGG.",
    "HHHHHHHHcHHcHHHHHHGG",
    "HHHHHHHHHHHHHHHHHHGG",
  ],
};

export const DEV_FACE_BLINK: SpriteDef = {
  pal: DEV_PAL,
  rows: [...Array(9).fill(""), ".....ss......ss.....", ".....ee......ee....."],
};

// ── Claude Code ──────────────────────────────────────────────────────────────
// Drawn from the block-character critter Claude Code shows in the terminal:
// a clay body, two eyes, stubby arms, four legs. Quadrant pixels are twice as
// tall as wide, so every row is doubled to keep its squat proportions.
const CLAWD_PAL: Palette = {
  c: "#D97757",
  C: "#EE9F82",
  B: "#B25A3F",
  e: "#1A1020",
  w: "#FFE7DA",
};

const L6 = "......";
const BODY = "c".repeat(24);
export const CLAWD: SpriteDef = {
  pal: CLAWD_PAL,
  rows: [
    L6 + "C".repeat(24) + L6,
    L6 + BODY + L6,
    L6 + BODY + L6,
    L6 + BODY + L6,
    L6 + "cccc" + "ew" + "c".repeat(12) + "ew" + "cccc" + L6,
    L6 + "cccc" + "ee" + "c".repeat(12) + "ee" + "cccc" + L6,
    L6 + "cccc" + "ee" + "c".repeat(12) + "ee" + "cccc" + L6,
    L6 + "cccc" + "ee" + "c".repeat(12) + "ee" + "cccc" + L6,
    ".." + "CCCC" + BODY + "CCCC" + "..",
    ".." + "c".repeat(32) + "..",
    ".." + "c".repeat(32) + "..",
    ".." + "BBBB" + BODY + "BBBB" + "..",
    L6 + BODY + L6,
    L6 + BODY + L6,
    L6 + BODY + L6,
    L6 + "B".repeat(24) + L6,
    "........cc..cc........cc..cc........",
    "........cc..cc........cc..cc........",
    "........BB..BB........BB..BB........",
    "........BB..BB........BB..BB........",
  ],
};

export const CLAWD_BLINK: SpriteDef = {
  pal: CLAWD_PAL,
  rows: [
    "",
    "",
    "",
    "",
    L6 + "....cc" + "............" + "cc",
    L6 + "....cc" + "............" + "cc",
    L6 + "....ee" + "............" + "ee",
    L6 + "....cc" + "............" + "cc",
  ],
};

// ── Emote bubbles (classic pixel-game reaction balloons) ─────────────────────
const BUBBLE_PAL: Palette = { K: "#2A2456", w: "#F6F3FF", k: "#1C1840", r: "#FF4D6D", o: "#FF6B33", g: "#2BD99F" };
const BUBBLE = [
  "..KKKKKKKK..",
  ".KwwwwwwwwK.",
  "KwwwwwwwwwwK",
  "KwwwwwwwwwwK",
  "KwwwwwwwwwwK",
  "KwwwwwwwwwwK",
  "KwwwwwwwwwwK",
  ".KwwwwwwwwK.",
  "..KKKwKKKK..",
  "....KwK.....",
  ".....K......",
];

function stamp(base: string[], mark: string[], ox: number, oy: number): string[] {
  return base.map((row, y) => {
    const m = mark[y - oy];
    if (!m) return row;
    const chars = row.split("");
    for (let i = 0; i < m.length; i++) if (m[i] !== ".") chars[ox + i] = m[i];
    return chars.join("");
  });
}

export type Emote = "!" | "?" | "…" | "♥" | "✓" | "z";
const MARKS: Record<Emote, string[]> = {
  "!": ["..kk..", "..kk..", "..kk..", "......", "..kk.."],
  "?": [".kkkk.", "....kk", "..kkk.", "......", "..kk.."],
  "…": ["......", "......", ".k.k.k", "......", "......"],
  "♥": [".rr.rr", "rrrrrr", "rrrrrr", ".rrrr.", "..rr.."],
  "✓": [".....g", "....gg", "g..gg.", "gggg..", ".gg..."],
  z: ["oooo..", "..oo..", ".oo...", "oooo..", "......"],
};
export const EMOTES: Record<Emote, SpriteDef> = Object.fromEntries(
  (Object.keys(MARKS) as Emote[]).map((k) => [k, { pal: BUBBLE_PAL, rows: stamp(BUBBLE, MARKS[k], 3, 2) }]),
) as Record<Emote, SpriteDef>;

// ── Rooftop props ────────────────────────────────────────────────────────────
export const MUG: SpriteDef = {
  pal: { a: "#FFF8EC", C: "#8B4E2B", m: "#E6DED0", M: "#B9AF9F", r: "#FF5A1F", h: "#D8D0C2" },
  rows: ["aaaaaa..", "aCCCCa..", "mmmmmmhh", "mrrrrm.h", "mmmmmm.h", "mmmmmmhh", "MmmmmM..", ".MMMM..."],
};

// 3×5 pixel glyphs for the neon sign.
const GLYPH: Record<string, string[]> = {
  S: ["###", "#..", "###", "..#", "###"],
  L: ["#..", "#..", "#..", "#..", "###"],
  C: ["###", "#..", "#..", "#..", "###"],
};

/** "SLC" as neon tube pixels, each glyph pixel drawn 2×2. */
export function neonRows(word = "SLC"): string[] {
  const rows: string[] = [];
  for (let gy = 0; gy < 5; gy++) {
    let line = "";
    for (const [i, ch] of [...word].entries()) {
      const g = GLYPH[ch] ?? ["...", "...", "...", "...", "..."];
      line += (i ? ".." : "") + g[gy].replace(/#/g, "nn").replace(/\./g, "..");
    }
    rows.push(line, line);
  }
  return rows;
}
