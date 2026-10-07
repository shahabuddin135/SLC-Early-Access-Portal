import type { CSSProperties, ReactNode } from "react";

// Flat isometric art. World axes: +x runs down-right on screen, +y runs
// down-left, +z is up. The two visible side faces of a box are its +y face
// ("left") and its +x face ("right"). Faces are flat gradient fills, with a
// thin moonlit edge on the top face — the clean SaaS-illustration look.

export const C30 = Math.cos(Math.PI / 6);
export type V3 = [number, number, number];

export function isoPt(x: number, y: number, z: number, s: number): [number, number] {
  return [(x - y) * C30 * s, (x + y) * 0.5 * s - z * s];
}
const pts = (a: Array<[number, number]>) => a.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

type Grad = [string, string];
interface Material {
  t: Grad;
  l: Grad;
  r: Grad;
  edge?: string;
}

export const MATERIALS: Record<string, Material> = {
  base: { t: ["#3A2F86", "#2C2470"], l: ["#261E60", "#1C1649"], r: ["#18133F", "#100C30"], edge: "rgba(201,190,255,0.55)" },
  ember: { t: ["#FFC9A8", "#FF9C6E"], l: ["#FF7C47", "#F0531F"], r: ["#D4461A", "#A93410"] },
  emberDeep: { t: ["#6A3326", "#552618"], l: ["#43201A", "#331712"], r: ["#2E1511", "#22100C"], edge: "rgba(255,170,130,0.45)" },
  blue: { t: ["#D3E3FF", "#A7C4FF"], l: ["#6E9BFF", "#4F7CF0"], r: ["#3D63D0", "#2E4CA8"] },
  blueDeep: { t: ["#22356A", "#1B2A57"], l: ["#162149", "#111A3A"], r: ["#0F1734", "#0B1128"], edge: "rgba(170,200,255,0.45)" },
  cream: { t: ["#FFF7E8", "#FFE6C2"], l: ["#FFD49E", "#F7B977"], r: ["#E39B5C", "#C47E45"] },
  magenta: { t: ["#FFD6EE", "#FFA8D6"], l: ["#FF5AA5", "#F0367F"], r: ["#C42466", "#9C1A50"] },
  done: { t: ["#C8FFEE", "#7CF5D0"], l: ["#2BD99F", "#16B886"], r: ["#0F8F68", "#0B6B4E"] },
  now: { t: ["#FFD3B8", "#FF9C6E"], l: ["#FF7C47", "#F0531F"], r: ["#D4461A", "#A93410"] },
  todo: { t: ["#4C4584", "#3B3572"], l: ["#2E2964", "#262153"], r: ["#211D4D", "#19163D"], edge: "rgba(201,190,255,0.35)" },
  plate: { t: ["#47AD86", "#2E8466"], l: ["#3B2F5E", "#2A2148"], r: ["#2A2148", "#1D1734"], edge: "rgba(190,255,225,0.55)" },
  rock: { t: ["#2B2366", "#2B2366"], l: ["#2E2670", "#120E33"], r: ["#1F1952", "#0B0920"] },
  wm: { t: ["#D5C2FF", "#B08CFF"], l: ["#8B5CF6", "#7C3AED"], r: ["#6D28D9", "#5B21B6"] },
  wmDeep: { t: ["#5B3BA8", "#4A2D8F"], l: ["#3F2580", "#331D69"], r: ["#2B1859", "#221247"] },
  board: { t: ["#FFFFFF", "#ECE8FF"], l: ["#D9D3F5", "#C8C0EE"], r: ["#F4F1FF", "#E4DEFB"] },
  wall: { t: ["#FFFFFF", "#EEF3FF"], l: ["#E6EDFC", "#D2DDF6"], r: ["#B9C9EA", "#A2B5DD"] },
  steel: { t: ["#6E6E92", "#55557A"], l: ["#3E3E5E", "#30304C"], r: ["#2A2A44", "#1F1F35"] },
  bezel: { t: ["#4A4A6A", "#3A3A58"], l: ["#26263C", "#1B1B2D"], r: ["#2F2F48", "#222238"], edge: "rgba(255,255,255,0.35)" },
};

/** Gradient defs for every material. Include once per <svg> that uses iso art. */
export function IsoDefs() {
  return (
    <defs>
      {Object.entries(MATERIALS).map(([k, m]) => (
        <g key={k}>
          <linearGradient id={`iso-${k}-t`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={m.t[0]} />
            <stop offset="1" stopColor={m.t[1]} />
          </linearGradient>
          <linearGradient id={`iso-${k}-l`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={m.l[0]} />
            <stop offset="1" stopColor={m.l[1]} />
          </linearGradient>
          <linearGradient id={`iso-${k}-r`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={m.r[0]} />
            <stop offset="1" stopColor={m.r[1]} />
          </linearGradient>
        </g>
      ))}
      <linearGradient id="iso-beam" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stopColor="#FF5AA5" stopOpacity="0.55" />
        <stop offset="1" stopColor="#FF5AA5" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="iso-screen" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#1A1426" />
        <stop offset="1" stopColor="#09080F" />
      </linearGradient>
      <radialGradient id="iso-orb" cx="0.35" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#FBE3FF" />
        <stop offset="0.45" stopColor="#D819E6" />
        <stop offset="1" stopColor="#6D28D9" />
      </radialGradient>
      {(["wm", "wc", "slc"] as const).map((k) => (
        <radialGradient key={k} id={`iso-glow-${k}`}>
          <stop offset="0" stopColor={k === "wm" ? "#9D6BFF" : k === "wc" ? "#4792F5" : "#FF6B33"} stopOpacity="0.42" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      ))}
    </defs>
  );
}

const fill = (m: string, f: "t" | "l" | "r") => `url(#iso-${m}-${f})`;

export function IsoBox({
  x,
  y,
  z,
  w,
  d,
  h,
  s,
  m,
  className,
  k,
  style,
  children,
  edge = true,
}: {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
  s: number;
  m: string;
  className?: string;
  k?: string;
  style?: CSSProperties;
  children?: ReactNode;
  edge?: boolean;
}) {
  const P = (a: number, b: number, c: number) => isoPt(a, b, c, s);
  const top = [P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)];
  const right = [P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)];
  const left = [P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)];
  const rim = [P(x, y + d, z + h), P(x + w, y + d, z + h), P(x + w, y, z + h)];
  return (
    <g className={className} data-k={k} style={style}>
      <polygon className="fl" points={pts(left)} fill={fill(m, "l")} />
      <polygon className="fr" points={pts(right)} fill={fill(m, "r")} />
      <polygon className="ft" points={pts(top)} fill={fill(m, "t")} />
      {edge && (
        <polyline
          points={pts(rim)}
          fill="none"
          stroke={MATERIALS[m]?.edge ?? "rgba(255,255,255,0.6)"}
          strokeWidth={1.3}
          strokeLinejoin="round"
        />
      )}
      {children}
    </g>
  );
}

/** Text laid onto a face of the iso world. */
export function FaceText({
  face,
  at,
  s,
  size = 12,
  color = "#FFFFFF",
  anchor = "middle",
  weight = 700,
  mono = true,
  opacity,
  children,
}: {
  face: "left" | "right" | "top";
  at: V3;
  s: number;
  size?: number;
  color?: string;
  anchor?: "start" | "middle" | "end";
  weight?: number;
  mono?: boolean;
  opacity?: number;
  children: ReactNode;
}) {
  const [sx, sy] = isoPt(at[0], at[1], at[2], s);
  const m =
    face === "left"
      ? `matrix(${C30} 0.5 0 1 ${sx} ${sy})`
      : face === "right"
        ? `matrix(${C30} -0.5 0 1 ${sx} ${sy})`
        : `matrix(${C30} 0.5 ${-C30} 0.5 ${sx} ${sy})`;
  return (
    <text
      transform={m}
      fontSize={size}
      fill={color}
      textAnchor={anchor}
      dominantBaseline="central"
      fontWeight={weight}
      opacity={opacity}
      style={{ fontFamily: mono ? "var(--st-mono)" : "var(--st-sans)", letterSpacing: "0.02em" }}
    >
      {children}
    </text>
  );
}

const Quad = ({ p, s, fill: f, opacity, className }: { p: V3[]; s: number; fill: string; opacity?: number; className?: string }) => (
  <polygon
    className={className}
    points={pts(p.map(([a, b, c]) => isoPt(a, b, c, s)))}
    fill={f}
    opacity={opacity}
  />
);

// ── The spec tree ────────────────────────────────────────────────────────────
// What `slc` writes, as one isometric building: the spec/ platform; SPEC.md as
// the tall router at the back; backend and frontend groups in the middle; the
// four global files across the front. Drawn back-to-front.

export const READ_ORDER = ["SPEC", "CONTEXT", "CONSTRAINTS", "SECURITY", "MEMORY", "B_ARCH", "B_CONTRACT", "B_TASKS"];

export function SpecTree({ s }: { s: number }) {
  const blk = "st-blk";
  const slabs = (x: number, key: string, m: string) => (
    <g className={blk} data-k={key}>
      {[0, 1, 2].map((n) => (
        <IsoBox key={n} x={x} y={4.2} z={0.61 + n * 0.24} w={1.75} d={1.15} h={0.17} s={s} m={m} />
      ))}
      <FaceText face="top" at={[x + 0.875, 4.775, 0.61 + 2 * 0.24 + 0.17]} s={s} size={11.5} color="#1B1230">
        tasks/
      </FaceText>
    </g>
  );
  const file = (key: string, label: string, x: number, y: number, z: number, w: number, d: number, h: number, m: string, ink = "#FFFFFF", size = 12) => (
    <IsoBox className={blk} k={key} x={x} y={y} z={z} w={w} d={d} h={h} s={s} m={m}>
      <FaceText face="left" at={[x + w / 2, y + d, z + h / 2]} s={s} size={size} color={ink}>
        {label}
      </FaceText>
    </IsoBox>
  );
  const [bx, by] = isoPt(4.2, 2.1, 3.35, s);
  const [bx2, by2] = isoPt(5.8, 0.5, 3.35, s);
  return (
    <g className="st-tree">
      <IsoBox className="st-blk" k="BASE" x={0} y={0} z={0} w={10} d={8} h={0.45} s={s} m="base">
        <FaceText face="left" at={[1.1, 8, 0.225]} s={s} size={13} color="#C9BEFF" anchor="start">
          spec/
        </FaceText>
      </IsoBox>

      <g className={blk} data-k="SPEC">
        <polygon
          className="st-beam"
          points={pts([
            [bx, by],
            [bx2, by2],
            [bx2 + 16, by2 - 280],
            [bx - 16, by - 280],
          ])}
          fill="url(#iso-beam)"
        />
        <IsoBox x={4.2} y={0.5} z={0.45} w={1.6} d={1.6} h={2.9} s={s} m="magenta">
          <FaceText face="left" at={[5, 2.1, 2.4]} s={s} size={13} color="#FFFFFF">
            SPEC.md
          </FaceText>
          <FaceText face="right" at={[5.8, 1.3, 2.4]} s={s} size={9.5} color="#FFD6EE" opacity={0.85}>
            read_order
          </FaceText>
        </IsoBox>
      </g>

      <IsoBox x={0.5} y={2.6} z={0.45} w={4.1} d={3.0} h={0.16} s={s} m="emberDeep" className="st-blk" k="BE" />
      {file("B_ARCH", "ARCH", 0.7, 2.8, 0.61, 1.75, 1.15, 1.25, "ember")}
      {file("B_PLAN", "PLAN", 2.65, 2.8, 0.61, 1.75, 1.15, 0.85, "ember")}
      {file("B_CONTRACT", "CONTRACT", 0.7, 4.2, 0.61, 1.75, 1.15, 0.95, "ember", "#FFFFFF", 11)}
      {slabs(2.65, "B_TASKS", "ember")}

      <IsoBox x={5.4} y={2.6} z={0.45} w={4.1} d={3.0} h={0.16} s={s} m="blueDeep" className="st-blk" k="FE" />
      {file("F_ARCH", "ARCH", 5.6, 2.8, 0.61, 1.75, 1.15, 1.05, "blue")}
      {file("F_PLAN", "PLAN", 7.55, 2.8, 0.61, 1.75, 1.15, 0.75, "blue")}
      {file("F_CONTRACT", "CONTRACT", 5.6, 4.2, 0.61, 1.75, 1.15, 0.85, "blue", "#FFFFFF", 11)}
      {slabs(7.55, "F_TASKS", "blue")}

      {file("CONTEXT", "CONTEXT", 0.35, 6.15, 0.45, 2.2, 1.3, 0.72, "cream", "#5A2E12")}
      {file("CONSTRAINTS", "CONSTRAINTS", 2.75, 6.15, 0.45, 2.2, 1.3, 0.72, "cream", "#5A2E12", 10.5)}
      {file("SECURITY", "SECURITY", 5.15, 6.15, 0.45, 2.2, 1.3, 0.72, "cream", "#5A2E12")}
      {file("MEMORY", "MEMORY", 7.55, 6.15, 0.45, 2.2, 1.3, 0.72, "cream", "#5A2E12")}
    </g>
  );
}

// ── The mission staircase ────────────────────────────────────────────────────
export const MISSION = [
  { label: "Connect AI", short: "AI" },
  { label: "Requirement", short: "Brief" },
  { label: "Scrutiny", short: "Scrutiny" },
  { label: "Backend specs", short: "Backend" },
  { label: "Checkpoint", short: "Setup" },
  { label: "Frontend specs", short: "Frontend" },
  { label: "Handoff", short: "Handoff" },
];

const STEP: V3 = [0.95, -1.55, 0.42];
/** Screen position of a pillar's top-centre, relative to pillar 0's base. */
export function stairTop(i: number, s: number): [number, number] {
  return isoPt(STEP[0] * i, STEP[1] * i, 0.5 + STEP[2] * i, s);
}

export function MissionStairs({ s }: { s: number }) {
  const order = [...MISSION.keys()].reverse();
  const tops = MISSION.map((_, i) => stairTop(i, s));
  return (
    <g className="st-stairs">
      {order.map((i) => {
        const cx = STEP[0] * i;
        const cy = STEP[1] * i;
        return (
          <IsoBox
            key={i}
            className="st-pil is-todo"
            k={String(i)}
            x={cx - 0.6}
            y={cy - 0.6}
            z={0}
            w={1.2}
            d={1.2}
            h={0.5 + STEP[2] * i}
            s={s}
            m="todo"
          />
        );
      })}
      <polyline
        className="st-path"
        points={tops.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ")}
        fill="none"
        stroke="url(#iso-path)"
        strokeWidth={3}
        strokeDasharray="2 9"
        strokeLinecap="round"
      />
      <defs>
        <linearGradient id="iso-path" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7CF5D0" />
          <stop offset="0.5" stopColor="#FF9C6E" />
          <stop offset="1" stopColor="#C9BEFF" />
        </linearGradient>
      </defs>
    </g>
  );
}

// ── Product islands ──────────────────────────────────────────────────────────
// Floating islands, each carrying one product SLC shaped. Local origin is the
// centre of the island's top surface.

function Underside({ s }: { s: number }) {
  const apex: V3 = [2, 2, -2.3];
  return (
    <g>
      <Quad p={[[0, 4, 0], [4, 4, 0], apex]} s={s} fill={fill("rock", "l")} />
      <Quad p={[[4, 0, 0], [4, 4, 0], apex]} s={s} fill={fill("rock", "r")} />
      <Quad p={[[0.4, 4, -0.5], [1.6, 4, -0.5], [1.1, 4, -1.4]]} s={s} fill="#3A3180" opacity={0.6} />
      <Quad p={[[4, 1.2, -0.7], [4, 2.6, -0.7], [4, 1.9, -1.6]]} s={s} fill="#2A2366" opacity={0.7} />
    </g>
  );
}

function WiseManager({ s }: { s: number }) {
  const winL: ReactNode[] = [];
  const winR: ReactNode[] = [];
  for (let z = 0.95; z < 4.0; z += 0.45) {
    const [a1, b1] = isoPt(1.2, 2.4, z, s);
    const [a2, b2] = isoPt(2.5, 2.4, z, s);
    winL.push(<line key={`l${z}`} x1={a1} y1={b1} x2={a2} y2={b2} stroke="#F3E8FF" strokeOpacity={0.62} strokeWidth={2.4} strokeDasharray="7 4" />);
    const [c1, d1] = isoPt(2.6, 1.0, z, s);
    const [c2, d2] = isoPt(2.6, 2.3, z, s);
    winR.push(<line key={`r${z}`} x1={c1} y1={d1} x2={c2} y2={d2} stroke="#E9D5FF" strokeOpacity={0.3} strokeWidth={2.4} strokeDasharray="7 4" />);
  }
  const cards: ReactNode[] = [];
  const colors = ["#0090FF", "#D819E6", "#34D399"];
  [3, 2, 2].forEach((n, c) => {
    const y0 = 0.95 + 0.85 * c;
    for (let k = 0; k < n; k++) {
      const z1 = 1.9 - 0.42 * k;
      cards.push(
        <Quad
          key={`${c}${k}`}
          p={[
            [3.075, y0, z1 - 0.3],
            [3.075, y0 + 0.7, z1 - 0.3],
            [3.075, y0 + 0.7, z1],
            [3.075, y0, z1],
          ]}
          s={s}
          fill={colors[c]}
          opacity={0.92}
        />,
      );
    }
  });
  const [ax, ay] = isoPt(1.85, 1.65, 4.5, s);
  const [ox, oy] = isoPt(0.5, 3.3, 2.9, s);
  return (
    <g>
      <IsoBox x={1.1} y={0.9} z={0.4} w={1.5} d={1.5} h={3.8} s={s} m="wm">
        {winL}
        {winR}
      </IsoBox>
      <IsoBox x={1.45} y={1.25} z={4.2} w={0.8} d={0.8} h={0.3} s={s} m="wmDeep" />
      <line x1={ax} y1={ay} x2={ax} y2={ay - 30} stroke="#C4B5FD" strokeWidth={2} />
      <circle cx={ax} cy={ay - 32} r={3.5} fill="#F0ABFC" className="st-blink-soft" />
      <IsoBox x={2.95} y={0.8} z={0.4} w={0.12} d={2.6} h={1.75} s={s} m="board">
        {cards}
      </IsoBox>
      <circle cx={ox} cy={oy} r={26} fill="#D819E6" opacity={0.18} />
      <circle cx={ox} cy={oy} r={13} fill="url(#iso-orb)" />
      <text x={ox} y={oy + 0.5} fontSize={9} fill="#FFFFFF" textAnchor="middle" dominantBaseline="central" fontWeight={800} style={{ fontFamily: "var(--st-mono)" }}>
        AI
      </text>
    </g>
  );
}

function WiseClassrooms({ s }: { s: number }) {
  const P = (a: number, b: number, c: number) => isoPt(a, b, c, s);
  const [p1x, p1y] = P(3.7, 1.0, 0.4);
  const [p2x, p2y] = P(3.7, 1.0, 3.25);
  const [stx, sty] = P(0.9, 0.5, 3.5);
  const star = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 7.5 : 17;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    return `${(stx + r * Math.cos(a)).toFixed(1)},${(sty + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");
  return (
    <g>
      <IsoBox x={0.7} y={1.2} z={0.4} w={2.6} d={1.6} h={1.4} s={s} m="wall">
        <Quad p={[[1.75, 2.81, 0.4], [2.25, 2.81, 0.4], [2.25, 2.81, 1.25], [1.75, 2.81, 1.25]]} s={s} fill="#1D74E8" />
        <Quad p={[[0.95, 2.81, 0.85], [1.45, 2.81, 0.85], [1.45, 2.81, 1.3], [0.95, 2.81, 1.3]]} s={s} fill="#FFE29A" />
        <Quad p={[[2.55, 2.81, 0.85], [3.05, 2.81, 0.85], [3.05, 2.81, 1.3], [2.55, 2.81, 1.3]]} s={s} fill="#FFE29A" />
        <Quad p={[[3.31, 1.45, 0.85], [3.31, 1.9, 0.85], [3.31, 1.9, 1.3], [3.31, 1.45, 1.3]]} s={s} fill="#FFD98A" opacity={0.85} />
        <Quad p={[[3.31, 2.1, 0.85], [3.31, 2.55, 0.85], [3.31, 2.55, 1.3], [3.31, 2.1, 1.3]]} s={s} fill="#FFD98A" opacity={0.85} />
      </IsoBox>
      <Quad p={[[0.6, 1.1, 1.8], [3.4, 1.1, 1.8], [3.4, 2.0, 2.55], [0.6, 2.0, 2.55]]} s={s} fill="#174E9E" />
      <Quad p={[[3.3, 1.2, 1.8], [3.3, 2.8, 1.8], [3.3, 2.0, 2.5]]} s={s} fill={fill("wall", "r")} />
      <Quad p={[[0.6, 2.9, 1.8], [3.4, 2.9, 1.8], [3.4, 2.0, 2.55], [0.6, 2.0, 2.55]]} s={s} fill="url(#iso-blue-l)" />
      <line x1={P(0.6, 2.0, 2.55)[0]} y1={P(0.6, 2.0, 2.55)[1]} x2={P(3.4, 2.0, 2.55)[0]} y2={P(3.4, 2.0, 2.55)[1]} stroke="#D3E3FF" strokeWidth={1.6} />
      <line x1={p1x} y1={p1y} x2={p2x} y2={p2y} stroke="#DDE6F5" strokeWidth={2} />
      <Quad p={[[3.7, 1.0, 3.2], [3.7, 0.15, 3.0], [3.7, 1.0, 2.72]]} s={s} fill="#4792F5" />
      <polygon points={star} fill="#FFD166" stroke="#FFF3C4" strokeWidth={1.2} />
      <text x={stx} y={sty + 27} fontSize={10} fill="#FFE7A3" textAnchor="middle" style={{ fontFamily: "var(--font-pixel)" }}>
        +50 XP
      </text>
    </g>
  );
}

function SlcSite({ s }: { s: number }) {
  return (
    <g>
      <IsoBox x={1.4} y={1.5} z={0.4} w={1.2} d={0.9} h={0.1} s={s} m="steel" />
      <IsoBox x={1.9} y={1.85} z={0.5} w={0.22} d={0.22} h={0.6} s={s} m="steel" />
      <IsoBox x={0.6} y={2.05} z={1.05} w={2.8} d={0.16} h={1.9} s={s} m="bezel">
        <Quad p={[[0.72, 2.215, 1.17], [3.28, 2.215, 1.17], [3.28, 2.215, 2.83], [0.72, 2.215, 2.83]]} s={s} fill="url(#iso-screen)" />
        <FaceText face="left" at={[1.0, 2.22, 2.55]} s={s} size={15} color="#FF4500" anchor="start" weight={800}>
          [SLC]
        </FaceText>
        <FaceText face="left" at={[1.0, 2.22, 2.17]} s={s} size={10.5} color="#F7F2EA" anchor="start" mono={false} weight={300}>
          specs, not vibes.
        </FaceText>
        <FaceText face="left" at={[1.0, 2.22, 1.86]} s={s} size={8} color="#C7D0C2" anchor="start">
          $ npx @wewiselabs/slc
        </FaceText>
        <Quad p={[[1.0, 2.216, 1.36], [1.85, 2.216, 1.36], [1.85, 2.216, 1.52], [1.0, 2.216, 1.52]]} s={s} fill="#FF4500" />
      </IsoBox>
      <IsoBox x={3.35} y={0.45} z={3.0} w={0.62} d={0.62} h={0.62} s={s} m="ember">
        <FaceText face="left" at={[3.66, 1.07, 3.31]} s={s} size={10} color="#FFFFFF" weight={800}>
          {"</>"}
        </FaceText>
      </IsoBox>
    </g>
  );
}

export function Island({ kind, s }: { kind: "wm" | "wc" | "slc"; s: number }) {
  const [ox, oy] = isoPt(2, 2, 0.4, s);
  return (
    <g transform={`translate(${(-ox).toFixed(1)},${(-oy).toFixed(1)})`}>
      <circle cx={ox} cy={oy - 40} r={s * 4.6} fill={`url(#iso-glow-${kind})`} />
      <Underside s={s} />
      <IsoBox x={0} y={0} z={0} w={4} d={4} h={0.4} s={s} m="plate" />
      {kind === "wm" ? <WiseManager s={s} /> : kind === "wc" ? <WiseClassrooms s={s} /> : <SlcSite s={s} />}
    </g>
  );
}
