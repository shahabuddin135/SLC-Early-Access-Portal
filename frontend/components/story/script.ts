// The SLC story — a two-person script (the builder + Claude Code) told across
// ten chapters under one moonlit sky. The spoken words live in lines.json
// (shared with video/narrate.py, which voices them with Kokoro); this file is
// the scene list and the timing. Scene visuals live in scenes.tsx.
//
// Every number quoted in the script was read off the real repos on 2026-10-07:
//   Wise Manager    spec/**/task_index.md → 152 + 139 = 291 tasks, 20 + 26 = 46 phases, 358 spec files
//   Wise Classrooms task_index.md entries  → 80 + 36 = 116 tasks, all `done`, 213 spec files,
//                   first commit 2026-07-20 → last 2026-09-22 (≈ 9 weeks)
//   SLC website     first commit 2026-02-19 is "Add frontend and backend specifications…"

import LINES from "./lines.json";
import VOICE from "./voice.json";

export type Who = "dev" | "claude";
export type Orient = "landscape" | "portrait";
export type Mood = "calm" | "drift" | "bright";

export interface Line {
  who: Who;
  text: string;
  /** What the narrator voice says, when it should differ from the subtitle. */
  say?: string;
}

export interface SceneMeta {
  id: string;
  num: string;
  title: string;
  /** Show the rooftop (and the duo sitting on it). */
  roof: boolean;
  mood: Mood;
  /** How hard the score plays: 0 ambient, 1 groove, 2 full. */
  energy: 0 | 1 | 2;
  /** Seconds of picture before the first line. */
  lead: number;
  /** Seconds of picture after the last line, before the cut. */
  tail: number;
  lines: Line[];
}

export const SPEAKERS: Record<Who, { name: string; role: string }> = {
  dev: { name: "Shahabuddin", role: "builder" },
  claude: { name: "Claude Code", role: "AI agent" },
};

const L = LINES as unknown as Record<string, Line[]>;
const scene = (m: Omit<SceneMeta, "lines">): SceneMeta => ({ ...m, lines: L[m.id] });

export const SCENES: SceneMeta[] = [
  scene({ id: "open", num: "01", title: "2:13 AM", roof: true, mood: "calm", energy: 0, lead: 3.9, tail: 0.5 }),
  scene({ id: "drift", num: "02", title: "The drift", roof: false, mood: "drift", energy: 1, lead: 1.1, tail: 0.9 }),
  scene({ id: "command", num: "03", title: "One command", roof: false, mood: "calm", energy: 1, lead: 1.2, tail: 0.6 }),
  scene({ id: "scrutiny", num: "04", title: "Scrutiny", roof: false, mood: "calm", energy: 1, lead: 1.0, tail: 0.7 }),
  scene({ id: "mission", num: "05", title: "The mission", roof: false, mood: "calm", energy: 2, lead: 1.3, tail: 0.6 }),
  scene({ id: "tree", num: "06", title: "The spec tree", roof: false, mood: "calm", energy: 2, lead: 2.2, tail: 0.8 }),
  scene({ id: "toolbelt", num: "07", title: "Day two", roof: false, mood: "calm", energy: 2, lead: 1.2, tail: 0.6 }),
  scene({ id: "built", num: "08", title: "What it built", roof: false, mood: "calm", energy: 2, lead: 1.0, tail: 1.0 }),
  scene({ id: "maker", num: "09", title: "The maker", roof: true, mood: "calm", energy: 1, lead: 0.9, tail: 1.2 }),
  scene({ id: "cta", num: "10", title: "Your turn", roof: true, mood: "bright", energy: 0, lead: 0.9, tail: 0 }),
];

/** Breath between two lines. */
export const GAP = 0.2;
/** The pixel-block cut between chapters (in + out). */
export const WIPE_SECONDS = 0.62;
/** How long the end card holds after the last line (the video uses it). */
export const END_HOLD = 3.6;

export const voiceInfo = VOICE as { voices: Record<Who, string>; speed: number; lines: Record<string, number> };
export const lineId = (sceneId: string, i: number) => `${sceneId}-${i}`;

/** Reading time for a subtitle, in seconds — only used when a line has no narration clip. */
export function readTime(text: string): number {
  const words = text.trim().split(/\s+/).length;
  return Math.min(6.4, Math.max(2.0, 0.95 + words * 0.26));
}

/** How long a line holds the screen: its narration clip plus a breath. */
export function lineSeconds(sceneIdx: number, i: number): number {
  const s = SCENES[sceneIdx];
  const clip = voiceInfo.lines[lineId(s.id, i)];
  return clip ? clip + GAP : readTime(s.lines[i].text);
}

/** When each scene starts and each line starts, in film seconds — the score and the video follow this. */
export function filmPlan() {
  let t = 0;
  const scenes = SCENES.map((s, si) => {
    const start = t;
    t += s.lead;
    const lines = s.lines.map((_, i) => {
      const at = t;
      t += lineSeconds(si, i);
      return at;
    });
    t += s.tail;
    const end = t;
    if (si < SCENES.length - 1) t += WIPE_SECONDS;
    return { start, lines, end };
  });
  return { scenes, end: t, total: t + END_HOLD };
}

/** Rough running time of the whole film, for the poster. */
export function filmSeconds(): number {
  return filmPlan().total;
}
