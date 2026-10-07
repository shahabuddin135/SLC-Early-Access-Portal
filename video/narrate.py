"""Voices the SLC story with Kokoro, the open text-to-speech model (Apache 2.0) that runs locally.

Reads every line from frontend/components/story/lines.json and writes, per line:
  frontend/public/story/voice/<id>.mp3     what the website film plays
  video/narration/<id>.wav                 the same clip, uncompressed, for the video mix
and records each clip's length in frontend/components/story/voice.json, which times the film.

    pip install kokoro-onnx soundfile          (already installed in the system Python 3.13)
    python narrate.py                           all lines
    python narrate.py open-2 maker-1            just these lines

The model files (kokoro-v1.0.onnx, voices-v1.0.bin) are read from KOKORO_DIR, which defaults to the
copy the Whiskerwood ads use in D:/city-builder/ad/cozy/tts.
"""
import json
import os
import subprocess
import sys

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

HERE = os.path.dirname(os.path.abspath(__file__))
FRONT = os.path.join(HERE, '..', 'frontend')
LINES = os.path.join(FRONT, 'components', 'story', 'lines.json')
META = os.path.join(FRONT, 'components', 'story', 'voice.json')
WEB = os.path.join(FRONT, 'public', 'story', 'voice')
WAV = os.path.join(HERE, 'narration')
KOKORO_DIR = os.environ.get('KOKORO_DIR', 'D:/city-builder/ad/cozy/tts')
FFMPEG = os.path.join(HERE, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe' if os.name == 'nt' else 'ffmpeg')

# who speaks with which voice — picked by Shahabuddin from the samples
VOICES = {'dev': 'am_liam', 'claude': 'bf_emma'}
SPEED = float(os.environ.get('SPEED', '1.08'))  # a little brisker than default: it's an ad
TARGET_RMS = 0.085  # both voices land at the same loudness


def trim(x, sr, thresh=0.01, pad=0.04):
    """Cut leading and trailing silence, keeping a short breath of padding."""
    idx = np.where(np.abs(x) > thresh)[0]
    if not len(idx):
        return x
    return x[max(0, idx[0] - int(pad * sr)):min(len(x), idx[-1] + int(pad * sr))]


def level(x):
    """Even loudness from line to line and speaker to speaker, with peaks kept below 0.95."""
    rms = float(np.sqrt(np.mean(x ** 2))) or 1.0
    x = x * (TARGET_RMS / rms)
    peak = float(np.max(np.abs(x)))
    return x * (0.95 / peak) if peak > 0.95 else x


def main():
    only = set(sys.argv[1:])
    lines = json.load(open(LINES, encoding='utf-8'))
    os.makedirs(WEB, exist_ok=True)
    os.makedirs(WAV, exist_ok=True)
    meta = json.load(open(META, encoding='utf-8')) if os.path.exists(META) else {'lines': {}}
    k = Kokoro(os.path.join(KOKORO_DIR, 'kokoro-v1.0.onnx'), os.path.join(KOKORO_DIR, 'voices-v1.0.bin'))
    for scene, items in lines.items():
        if scene.startswith('_'):
            continue
        for i, line in enumerate(items):
            lid = f'{scene}-{i}'
            if only and lid not in only:
                continue
            voice = VOICES[line['who']]
            text = line.get('say') or line['text']
            audio, sr = k.create(text, voice=voice, speed=SPEED, lang='en-gb' if voice.startswith('b') else 'en-us')
            audio = level(trim(np.asarray(audio, dtype=np.float32), sr))
            wav = os.path.join(WAV, f'{lid}.wav')
            sf.write(wav, audio, sr, subtype='PCM_16')
            subprocess.run([FFMPEG, '-y', '-loglevel', 'error', '-i', wav, '-ac', '1', '-ar', str(sr), '-b:a', '96k',
                            os.path.join(WEB, f'{lid}.mp3')], check=True)
            meta['lines'][lid] = round(len(audio) / sr, 3)
            print(f'{lid:12s} {voice:9s} {len(audio) / sr:5.2f} s  {line["text"]}')
    meta['voices'] = VOICES
    meta['speed'] = SPEED
    with open(META, 'w', encoding='utf-8') as f:
        json.dump(meta, f, indent=2)
        f.write('\n')
    total = sum(meta['lines'].values())
    print(f'\n{len(meta["lines"])} lines, {total:.1f} s of narration -> {os.path.relpath(META, HERE)}')


if __name__ == '__main__':
    main()
