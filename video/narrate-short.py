"""Voices the SLC short (frontend/components/short/lines.json) with Kokoro, locally.

Each line is performed in parts: every part is generated on its own, at its own pace, then the parts are
joined with the pauses the script asks for. That gives sentence-final intonation where a beat lands
("Oh." ... "You wrote it all down.") instead of one flat read. Every clip then gets a small voice chain
(low-cut, warmth, presence, de-harsh, gentle compression) so it sits forward in the mix like a dialogue
track, not a TTS export.

For the film, it also measures per clip:
  env    mouth openness, one digit (0-9) per 1/30 s, for lip-sync
  words  start/end of every caption word (Whisper word timestamps, aligned to the caption), for karaoke
and writes them to frontend/components/short/voice.json, which times the whole film.

    python narrate-short.py              all lines
    python narrate-short.py hi oh        just these
"""
import json
import os
import re
import subprocess
import sys
import tempfile
from difflib import SequenceMatcher

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

HERE = os.path.dirname(os.path.abspath(__file__))
FRONT = os.path.join(HERE, '..', 'frontend')
LINES = os.path.join(FRONT, 'components', 'short', 'lines.json')
META = os.path.join(FRONT, 'components', 'short', 'voice.json')
WEB = os.path.join(FRONT, 'public', 'story', 'short')
WAV = os.path.join(HERE, 'narration-short')
KOKORO_DIR = os.environ.get('KOKORO_DIR', 'D:/city-builder/ad/cozy/tts')
WHISPER_PY = os.path.join(KOKORO_DIR, 'py')
FFMPEG = os.path.join(HERE, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe' if os.name == 'nt' else 'ffmpeg')
FPS = 30
TARGET_RMS = 0.09

# Words Kokoro's phonemizer gets wrong, respelled the way they are said.
SAY = {r'\bPostgres\b': 'Post-gress'}

VOICE_CHAIN = ','.join([
    'highpass=f=75',
    'equalizer=f=180:t=q:w=0.9:g=2.5',     # chest / weight
    'equalizer=f=3000:t=q:w=1.0:g=1.8',    # presence, so words cut through the score
    'equalizer=f=8000:t=q:w=1.5:g=-2',     # tame the synthetic fizz
    'acompressor=threshold=0.1:ratio=2.5:attack=5:release=120:makeup=1.4',
])


def trim(x, sr, thresh=0.008, pad=0.03):
    idx = np.where(np.abs(x) > thresh)[0]
    if not len(idx):
        return x
    return x[max(0, idx[0] - int(pad * sr)):min(len(x), idx[-1] + int(pad * sr))]


def fx(x, sr):
    with tempfile.TemporaryDirectory() as d:
        a, b = os.path.join(d, 'a.wav'), os.path.join(d, 'b.wav')
        sf.write(a, x, sr, subtype='FLOAT')
        subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-i', a, '-af', VOICE_CHAIN, '-c:a', 'pcm_f32le', b], check=True)
        y, _ = sf.read(b, dtype='float32')
    return y


def level(x):
    rms = float(np.sqrt(np.mean(x ** 2))) or 1.0
    x = x * (TARGET_RMS / rms)
    peak = float(np.max(np.abs(x)))
    return x * (0.95 / peak) if peak > 0.95 else x


def envelope(x, sr):
    hop = sr // FPS
    frames = [float(np.sqrt(np.mean(x[i:i + hop] ** 2))) for i in range(0, len(x), hop)]
    ref = np.percentile([f for f in frames if f > 0.005] or [1], 92) or 1
    return ''.join(str(min(9, int(9 * f / ref))) for f in frames)


def norm(w):
    w = w.lower().replace('47', 'fortyseven').replace('48', 'fortyeight')
    return re.sub(r'[^a-z0-9]', '', w)


def align(caption, heard, dur):
    """Times for each caption word, from Whisper's words; gaps are filled by length."""
    cap = caption.split()
    cn = [norm(w) for w in cap]
    hn = [norm(h[0]) for h in heard]
    times = [None] * len(cap)
    for a, b, size in SequenceMatcher(None, cn, hn, autojunk=False).get_matching_blocks():
        for i in range(size):
            times[a + i] = [heard[b + i][1], heard[b + i][2]]
    i = 0
    while i < len(cap):
        if times[i] is not None:
            i += 1
            continue
        j = i
        while j < len(cap) and times[j] is None:
            j += 1
        t0 = times[i - 1][1] if i > 0 else 0.03
        t1 = times[j][0] if j < len(cap) else dur
        weights = [max(1, len(cn[k])) for k in range(i, j)]
        tot = sum(weights)
        t = t0
        for k, wgt in zip(range(i, j), weights):
            d = (t1 - t0) * wgt / tot
            times[k] = [t, t + d]
            t += d
        i = j
    out, last = [], 0.0
    for s, e in times:
        s = max(last, min(s, dur))
        e = max(s, min(e, dur))
        out.append([round(s, 3), round(e, 3)])
        last = s
    return out


def main():
    only = set(sys.argv[1:])
    script = json.load(open(LINES, encoding='utf-8'))
    voices = {**script['voices'], **({'claude': os.environ['CLAUDE_VOICE']} if 'CLAUDE_VOICE' in os.environ else {}),
              **({'dev': os.environ['DEV_VOICE']} if 'DEV_VOICE' in os.environ else {})}
    os.makedirs(WEB, exist_ok=True)
    os.makedirs(WAV, exist_ok=True)
    meta = json.load(open(META, encoding='utf-8')) if os.path.exists(META) else {'lines': {}}
    if meta.get('voices') != voices:
        only = set()  # a voice changed: re-voice everything so the cast stays consistent
    k = Kokoro(os.path.join(KOKORO_DIR, 'kokoro-v1.0.onnx'), os.path.join(KOKORO_DIR, 'voices-v1.0.bin'))
    sys.path.insert(0, WHISPER_PY)
    from faster_whisper import WhisperModel
    whisper = WhisperModel('base.en', device='cpu', compute_type='int8', download_root=os.path.join(KOKORO_DIR, 'whisper'))

    for line in script['lines']:
        lid = line['id']
        if only and lid not in only:
            continue
        voice = voices[line['who']]
        lang = 'en-gb' if voice.startswith('b') else 'en-us'
        pieces, sr = [], 24000
        for say, speed, pause in line['parts']:
            for pat, rep in SAY.items():
                say = re.sub(pat, rep, say)
            a, sr = k.create(say, voice=voice, speed=speed, lang=lang)
            pieces.append(trim(np.asarray(a, dtype=np.float32), sr))
            if pause:
                pieces.append(np.zeros(int(pause * sr), dtype=np.float32))
        audio = level(fx(np.concatenate(pieces), sr))
        dur = len(audio) / sr

        wav = os.path.join(WAV, f'{lid}.wav')
        sf.write(wav, audio, sr, subtype='PCM_16')
        subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-b:a', '128k', os.path.join(WEB, f'{lid}.mp3')], check=True)

        # half a second of silence either side keeps Whisper from clipping the first word; no prompt,
        # because a prompt makes it "hear" the script again after the clip ends
        a16 = np.interp(np.linspace(0, len(audio) - 1, int(dur * 16000)), np.arange(len(audio)), audio).astype(np.float32)
        pad = np.zeros(8000, dtype=np.float32)
        segs, _ = whisper.transcribe(np.concatenate([pad, a16, pad]), beam_size=5, word_timestamps=True,
                                     condition_on_previous_text=False)
        heard = [(w.word, w.start - 0.5, w.end - 0.5) for s in segs for w in (s.words or [])]
        words = align(line['text'], heard, dur)

        # "hold": {"<word index>": seconds} lengthens the pause after that word, for a beat that has to land
        for wi, extra in sorted(((int(i), s) for i, s in line.get('hold', {}).items()), reverse=True):
            gap0, gap1 = words[wi][1], words[wi + 1][0]
            at = int((gap0 + gap1) / 2 * sr)
            audio = np.concatenate([audio[:at], np.zeros(int(extra * sr), dtype=np.float32), audio[at:]])
            for w in words[wi + 1:]:
                w[0], w[1] = round(w[0] + extra, 3), round(w[1] + extra, 3)
        if line.get('hold'):
            dur = len(audio) / sr
            sf.write(wav, audio, sr, subtype='PCM_16')
            subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-b:a', '128k', os.path.join(WEB, f'{lid}.mp3')], check=True)

        meta['lines'][lid] = {
            'dur': round(dur, 3),
            'env': envelope(audio, sr),
            'words': words,
            'heard': ' '.join(h[0].strip() for h in heard),
        }
        print(f'{lid:8} {voice:11} {dur:5.2f} s  heard: {meta["lines"][lid]["heard"]}')

    meta['voices'] = voices
    meta['lines'] = {l['id']: meta['lines'][l['id']] for l in script['lines'] if l['id'] in meta['lines']}
    with open(META, 'w', encoding='utf-8') as f:
        json.dump(meta, f, indent=1)
        f.write('\n')
    print(f'\n{len(meta["lines"])} lines, {sum(v["dur"] for v in meta["lines"].values()):.1f} s of dialogue -> {os.path.relpath(META, HERE)}')


if __name__ == '__main__':
    main()
