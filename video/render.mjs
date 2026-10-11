// Renders the SLC story film (the website's /story page) to video.
//
//   node render.mjs                       vertical (Reels) + landscape (LinkedIn), 30 fps
//   node render.mjs --format vertical     just one: vertical | landscape | square
//   node render.mjs --preview --times 3,12.5,40      stills at those seconds only (fast check)
//   node render.mjs --url http://localhost:3000      use a site that's already running
//   node render.mjs --film short          "Have we met?" (/story/short) → out/slc-short-vertical.mp4
//
// Needs the site built (npm run build in ../frontend) and Google Chrome. Output lands in out/:
//   slc-story-<format>.mp4   the video: H.264 + AAC, mastered to -14 LUFS
//   slc-story-<format>.wav   the soundtrack on its own
//   slc-story.srt            captions (LinkedIn lets you upload them)
//   cover-<format>.jpg       a frame for the thumbnail
//
// How it works: the page runs on a virtual clock (Date, performance.now and
// requestAnimationFrame are replaced before anything loads), so GSAP and every
// CSS animation advance exactly one frame per step and every render is
// identical. The film records its sound cues as it plays; the soundtrack is
// then rendered offline from them, so picture and sound can't drift.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import ffmpegPath from 'ffmpeg-static';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONT = path.resolve(HERE, '..', 'frontend');
const OUT = path.join(HERE, 'out');
const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const PREVIEW = args.includes('--preview');
const FPS = Number(opt('--fps', 30));
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const TIMES = (opt('--times', '') || '').split(',').filter(Boolean).map(Number);

// Each format's frame, and the safe zone the story is kept inside (top, right,
// bottom, left in px). Reels lays the caption and buttons over the bottom and
// right edge, so the vertical cut keeps its story clear of them; the sky still
// fills the whole frame.
const FORMATS = {
  vertical: { w: 1080, h: 1920, safe: [90, 0, 300, 0] },
  landscape: { w: 1920, h: 1080, safe: [0, 0, 0, 0] },
  square: { w: 1080, h: 1080, safe: [0, 0, 0, 0] },
  // the website's "watch the story" card: silent montage + thumbnail (--format teaser)
  teaser: { w: 800, h: 450, safe: [0, 0, 0, 0] },
};
// --film story: the long film (/story); --film short: "Have we met?" (/story/short), vertical-native
const FILM = opt('--film', 'story');
if (!['story', 'short'].includes(FILM)) throw new Error(`unknown film ${FILM}`);
const ROUTE = FILM === 'short' ? '/story/short' : '/story';
const which = opt('--format', 'all');
const formats = which === 'all' ? (FILM === 'short' ? ['vertical'] : ['vertical', 'landscape']) : which.split(',');
if (FILM === 'short' && formats.includes('teaser')) throw new Error('the teaser is cut from the long film');
for (const f of formats) if (!FORMATS[f]) throw new Error(`unknown format ${f}`);
fs.mkdirSync(OUT, { recursive: true });

// --- the site: use --url, or start the production build on a spare port ---
let site = opt('--url', '');
let server = null;
const up = (url) =>
  new Promise((r) => {
    const req = http.get(url, (res) => {
      res.resume();
      r(res.statusCode < 500);
    });
    req.on('error', () => r(false));
    req.setTimeout(4000, () => {
      req.destroy();
      r(false);
    });
  });
if (!site) {
  if (!fs.existsSync(path.join(FRONT, '.next', 'BUILD_ID'))) {
    console.error('Build the site first: cd ../frontend && npm run build');
    process.exit(1);
  }
  // a fresh port every run, so a server left over from an older build is never reused
  const port = await new Promise((r) => {
    const s = http.createServer().listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => r(p));
    });
  });
  site = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, [path.join(FRONT, 'node_modules', 'next', 'dist', 'bin', 'next'), 'start', '-p', String(port), '-H', '127.0.0.1'], {
    cwd: FRONT,
    stdio: 'ignore',
  });
  for (let i = 0; i < 120 && !(await up(`${site}/story`)); i++) await new Promise((r) => setTimeout(r, 500));
}
if (!(await up(`${site}/story`))) {
  console.error(`The site isn't answering at ${site}`);
  process.exit(1);
}

const run = (cmd, a) =>
  new Promise((res, rej) => {
    const p = spawn(cmd, a, { stdio: ['ignore', 'inherit', 'inherit'] });
    p.on('close', (c) => (c === 0 ? res() : rej(new Error(`${path.basename(cmd)} exited ${c}`))));
  });

// --- the virtual clock, installed before any page script runs ---
function virtualClock() {
  const C = { t: 0 };
  const realTimeout = window.setTimeout.bind(window);
  const RealDate = Date;
  const base = new RealDate('2026-10-07T02:13:00').getTime();
  performance.now = () => C.t;
  class VDate extends RealDate {
    constructor(...a) {
      if (a.length) super(...a);
      else super(base + C.t);
    }
    static now() {
      return base + C.t;
    }
  }
  window.Date = VDate;
  let queue = new Map();
  let id = 0;
  window.requestAnimationFrame = (cb) => {
    queue.set(++id, cb);
    return id;
  };
  window.cancelAnimationFrame = (i) => queue.delete(i);
  const flush = () => {
    const cbs = [...queue.values()];
    queue = new Map();
    for (const cb of cbs) cb(C.t);
  };
  const starts = new WeakMap();
  const driveCss = () => {
    for (const a of document.getAnimations()) {
      let s = starts.get(a);
      if (s === undefined) {
        s = C.t;
        starts.set(a, s);
      }
      if (a.playState !== 'paused') a.pause();
      a.currentTime = C.t - s;
    }
  };
  const settle = () => new Promise((r) => realTimeout(r, 0));
  // one frame: advance the clock, let GSAP tick, let React commit and run its
  // effects (which start new tweens at this exact time), then pose CSS animations
  window.__vstep = async (ms) => {
    C.t += ms;
    flush();
    for (let k = 0; k < 4; k++) await settle();
    flush();
    await settle();
    driveCss();
  };
}

async function renderFormat(name) {
  const F = FORMATS[name];
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    protocolTimeout: 600000,
    args: ['--no-sandbox', '--force-color-profile=srgb', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: F.w, height: F.h, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/404|vercel|insights|ingest|posthog/i.test(m.text())) errors.push(m.text());
  });
  await page.evaluateOnNewDocument(virtualClock);
  await page.goto(`${site}${ROUTE}?render=1&safe=${F.safe.join(",")}`, { waitUntil: "load", timeout: 120000 });
  await page
    .waitForFunction(() => window.__story && document.fonts.status === 'loaded', { polling: 100, timeout: 60000 })
    .catch((e) => {
      throw new Error(`the film never became ready (${e.message}); page errors: ${errors.join(' | ') || 'none'}`);
    });
  for (let i = 0; i < 3; i++) await page.evaluate(() => window.__vstep(0));
  const plan = await page.evaluate(() => window.__story.plan);
  const total = Math.ceil(plan.total * FPS);
  const dt = 1000 / FPS;
  await page.evaluate(() => window.__story.start());
  const t0 = Date.now();
  const tag = `slc-${FILM}-${name}`;

  if (name === 'teaser') {
    // a short, silent montage for the website's "watch the story" card, plus its thumbnail
    const S = plan.scenes;
    const last = S[S.length - 1].lines;
    const windows = [
      [S[0].start + 0.35, S[0].start + 2.75],
      [S[5].start + 0.25, S[5].start + 2.45],
      [S[7].start + 0.1, S[7].start + 2.3],
      [last[last.length - 1] + 0.3, last[last.length - 1] + 2.7],
    ].map(([a, b]) => [Math.round(a * FPS), Math.round(b * FPS)]);
    const thumbAt = Math.round((S[0].start + 2.55) * FPS);
    const end = windows[windows.length - 1][1];
    const web = path.join(FRONT, 'public', 'story');
    fs.mkdirSync(web, { recursive: true });
    const ff = spawn(
      ffmpegPath,
      ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-pix_fmt', 'yuv420p', '-profile:v', 'main', '-an', '-movflags', '+faststart',
        path.join(web, 'preview.mp4')],
      { stdio: ['pipe', 'inherit', 'inherit'] },
    );
    const done = new Promise((r) => ff.on('close', r));
    for (let i = 0; i <= end; i++) {
      await page.evaluate((ms) => window.__vstep(ms), i ? dt : 0);
      const keep = windows.some(([a, b]) => i >= a && i < b);
      if (!keep && i !== thumbAt) continue;
      const buf = await page.screenshot({ type: 'jpeg', quality: 92 });
      if (i === thumbAt) fs.writeFileSync(path.join(web, 'thumb.jpg'), buf);
      if (keep && !ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    }
    ff.stdin.end();
    if ((await done) !== 0) throw new Error('ffmpeg failed on the teaser');
    console.log(`teaser: frontend/public/story/preview.mp4 + thumb.jpg in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  } else if (PREVIEW) {
    const dir = path.join(OUT, `stills-${name}`);
    fs.mkdirSync(dir, { recursive: true });
    const want = TIMES.length ? TIMES : Array.from({ length: Math.ceil(plan.total / 4) }, (_, i) => i * 4 + 1);
    const frames = new Map(want.map((t) => [Math.round(t * FPS), t]));
    const last = Math.max(...frames.keys());
    for (let i = 0; i <= last; i++) {
      await page.evaluate((ms) => window.__vstep(ms), i ? dt : 0);
      if (frames.has(i)) await page.screenshot({ path: path.join(dir, `t${String(frames.get(i)).replace('.', '_')}.jpg`), type: 'jpeg', quality: 90 });
    }
    console.log(`${name}: ${frames.size} stills in ${((Date.now() - t0) / 1000).toFixed(0)} s -> ${path.relative(HERE, dir)}`);
  } else {
    const silent = path.join(OUT, `${tag}.video.mp4`);
    const ff = spawn(
      ffmpegPath,
      ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-r', String(FPS), silent],
      { stdio: ['pipe', 'inherit', 'inherit'] },
    );
    const done = new Promise((r) => ff.on('close', r));
    const coverAt = Math.round((plan.cover ?? plan.total - 0.6) * FPS);
    for (let i = 0; i < total; i++) {
      await page.evaluate((ms) => window.__vstep(ms), i ? dt : 0);
      const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if (i === coverAt) fs.writeFileSync(path.join(OUT, `cover-${FILM === "short" ? "short-" : ""}${name}.jpg`), buf);
      if (i % (FPS * 5) === 0) {
        const s = (Date.now() - t0) / 1000;
        process.stdout.write(`\r${name}: ${i}/${total} frames, ${s.toFixed(0)} s elapsed, ~${((s / Math.max(1, i)) * (total - i) / 60).toFixed(1)} min left   `);
      }
    }
    ff.stdin.end();
    if ((await done) !== 0) throw new Error('ffmpeg failed while encoding frames');

    // the soundtrack, from the cues the film recorded while it played
    const wavB64 = await page.evaluate(() => window.__story.soundtrack());
    const wav = path.join(OUT, `${tag}.wav`);
    fs.writeFileSync(wav, Buffer.from(wavB64, 'base64'));
    const mp4 = path.join(OUT, `${tag}.mp4`);
    await run(ffmpegPath, ['-y', '-loglevel', 'error', '-i', silent, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
      '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', mp4]);
    fs.rmSync(silent);
    console.log(`\n${name}: ${path.relative(HERE, mp4)} (${(fs.statSync(mp4).size / 1e6).toFixed(1)} MB) in ${((Date.now() - t0) / 60000).toFixed(1)} min`);
  }
  if (errors.length) console.log(`${name} page errors:`, errors.slice(0, 5).join(' | '));
  await browser.close();
  return plan;
}

// captions for LinkedIn, from the same plan the film plays
function srt(plan, lines) {
  const ts = (s) => {
    const ms = Math.round(s * 1000);
    const p = (n, w = 2) => String(n).padStart(w, '0');
    return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
  };
  const names = { dev: 'Shahabuddin', claude: 'Claude Code' };
  const out = [];
  let n = 1;
  const ids = Object.keys(lines).filter((k) => !k.startsWith('_'));
  plan.scenes.forEach((sc, si) => {
    const items = lines[ids[si]];
    sc.lines.forEach((start, li) => {
      const end = li + 1 < sc.lines.length ? sc.lines[li + 1] : sc.end;
      out.push(`${n++}\n${ts(start)} --> ${ts(end - 0.05)}\n${names[items[li].who]}: ${items[li].text}\n`);
    });
  });
  return out.join('\n');
}

// the short's captions come with its plan: [{ start, end, who, text }]
function captionsSrt(caps) {
  const ts = (s) => {
    const ms = Math.round(s * 1000);
    const p = (n, w = 2) => String(n).padStart(w, '0');
    return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
  };
  const names = { claude: 'Claude', dev: 'You' };
  return caps.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end - 0.03)}\n${names[c.who]}: ${c.text}\n`).join('\n');
}

try {
  const plans = await Promise.all(formats.map(renderFormat));
  if (!PREVIEW && FILM === 'short') {
    fs.writeFileSync(path.join(OUT, 'slc-short.srt'), captionsSrt(plans[0].captions));
    console.log(`captions: out/slc-short.srt · runtime ${plans[0].total.toFixed(1)} s`);
  } else if (!PREVIEW && !formats.every((f) => f === 'teaser')) {
    const lines = JSON.parse(fs.readFileSync(path.join(FRONT, 'components', 'story', 'lines.json'), 'utf8'));
    fs.writeFileSync(path.join(OUT, 'slc-story.srt'), srt(plans[0], lines));
    console.log(`captions: out/slc-story.srt · runtime ${plans[0].total.toFixed(1)} s`);
  }
} finally {
  server?.kill();
}
