# The SLC films — video

Two films, both rendered from the website to video with Kokoro voices, a synthesized score and
sound effects:

- **"Have we met?"** (`/story/short`): the ~55-second Reel. Every session, Claude meets you for the
  first time, so you write it a letter. See [The short](#the-short-have-we-met) below.
- **The SLC story** (`/story`): the long film, ~2½ minutes.

## The short: "Have we met?"

```bash
cd ../frontend && npm run build
cd ../video && node render.mjs --film short     # → out/slc-short-vertical.mp4 (~10 min)
```

Output: `slc-short-vertical.mp4` (1080 × 1920, captions burned in), `slc-short.srt`,
`cover-short-vertical.jpg` (the hook frame) and `slc-short-vertical.wav`.

- **The script** is `frontend/components/short/lines.json`. Each line is performed in `parts`:
  `[what to say, pace, pause after]`, generated separately so a beat gets its own intonation.
  `hold: {"<word index>": seconds}` stretches the pause after a word. Then:
  `python narrate-short.py` (all lines) or `python narrate-short.py oh dont` (some).
- **The film** (shots, camera, expressions, sound cues, music cues) is
  `frontend/components/short/film.ts`; the shots are drawn in `shots.tsx`, the faces in
  `sprites.ts`, the score and effects in `sound.ts`. Timing comes from the voice clips, so editing a
  line re-times the picture.
- **Voices:** Claude is `af_heart`, you are `am_michael`. Every candidate reading the real lines is
  in `voice-samples/short/` — to swap: `CLAUDE_VOICE=bf_emma DEV_VOICE=am_liam python narrate-short.py`
  (or change `voices` in `lines.json`), rebuild, re-render.
- **Check a frame without rendering:** open `/story/short?t=12.5` (any second).
- Words Kokoro says wrong are respelled in `SAY` in `narrate-short.py` (it reads "Postgres" as
  "post-grrz"). After any change, `narrate-short.py` prints what Whisper heard for every line.

## The long film

Renders the website's long film (`/story`) to video for Instagram and LinkedIn.

**Output** (in `out/`):

| File | For |
|---|---|
| `slc-story-vertical.mp4` | 1080 × 1920, 30 fps. Instagram Reels, LinkedIn mobile. The story stays clear of the Reels header and caption area. |
| `slc-story-landscape.mp4` | 1920 × 1080, 30 fps. LinkedIn feed, YouTube, the website. |
| `slc-story.srt` | Captions. LinkedIn lets you attach them when you post. |
| `cover-*.jpg` | A frame from the end card, for a cover image. |
| `slc-story-*.wav` | The soundtrack on its own. |

Both videos are H.264 + AAC, mastered to −14 LUFS (the level Instagram and LinkedIn play at),
with subtitles burned in, because most people watch muted.

## Make it

```bash
npm install                          # once: Puppeteer + a bundled ffmpeg
cd ../frontend && npm run build      # the renderer serves the production build
cd ../video
node render.mjs                      # both videos (~20–30 min)
node render.mjs --format vertical    # just one
node render.mjs --preview --times 3,40,90     # stills at those seconds, to check framing (~2 min)
node render.mjs --format teaser      # the website card's preview clip + thumbnail
```

Needs Google Chrome (set `CHROME=` if it isn't in the default Windows location).

## Change the words or the voices

Every spoken line is in `frontend/components/story/lines.json` (`text` is the subtitle, `say` is
what the voice reads when it should differ, e.g. "S L C"). Write "AI" and "API" as they are, not
"A I": Kokoro reads a lone "A" as the article, and "A P I key" comes out as "pik". After editing:

```bash
python narrate.py                    # all lines (or: python narrate.py maker-1 cta-0)
```

That re-voices the lines with [Kokoro](https://github.com/thewh1teagle/kokoro-onnx) (Apache 2.0,
runs locally), writes the clips the website plays (`frontend/public/story/voice/`), and records
each clip's length in `frontend/components/story/voice.json`. The film times every line from those
lengths, so the picture follows the voice automatically. Rebuild the site, then re-render.

- Voices: `am_liam` speaks Shahabuddin's lines, `bf_emma` speaks Claude Code's (`VOICES` in
  `narrate.py`). Pace: `SPEED=1.12 python narrate.py`.
- The model files are read from `D:/city-builder/ad/cozy/tts` (set `KOKORO_DIR` to move them).
  Kokoro lives in the system Python 3.13 (`C:/Users/Shahab/AppData/Local/Programs/Python/Python313`),
  not in this repo's `.venv`.

## How it works

`render.mjs` starts the site's production build on a free port and opens `/story?render=1` in
headless Chrome. Before any page script runs, it swaps `Date`, `performance.now` and
`requestAnimationFrame` for a virtual clock. Each frame, it advances that clock by 1/30 s, lets
GSAP tick, lets React commit, poses every CSS animation at the exact time, and pipes a screenshot
into ffmpeg. Every render comes out identical.

While it plays, the film records its sound cues: narration lines, every whoosh, pop, stamp and
key-click, and the chapter changes that drive the score. The soundtrack is then rendered offline
from those cues (`renderSoundtrack` in `frontend/components/story/audio.ts`), so picture and sound
can't drift, then muxed and loudness-normalised.
