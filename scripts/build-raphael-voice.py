"""Builds the voice lines Raphael speaks on /lab/raphael.

    <chibi-voice-venv>/python -I scripts/build-raphael-voice.py

Her own (cloned) voice is personal and never published, so the page uses
Kokoro, the stock voice she falls back on: kokoro-v1.0 with the `bf_emma`
preset at speed 1.0, exactly as her voice process ships it (Apache-2.0 model
and voices). Needs `kokoro_onnx`, `numpy` and `soundfile` (the Chibi-Agent
voice venv has all three), the two model files, and ffmpeg on PATH.

Writes, for each line in LINES:
- public/audio/raphael/<id>.mp3 (mono, 64 kbit/s)
- src/lib/chibi/voiceLines.json: the text, how she acts (wave or think
  first), the duration and a 60 Hz loudness envelope (0..1) that moves her
  mouth, so the page needs no Web Audio analyser.

Deterministic for a given model: re-running gives the same envelope.
"""

import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parent.parent
MODELS = Path(os.environ.get('KOKORO_DIR', r'D:\Projects\Chibi-Agent-Project\ChibiAgent\models\kokoro'))
OUT_AUDIO = ROOT / 'public' / 'audio' / 'raphael'
OUT_JSON = ROOT / 'src' / 'lib' / 'chibi' / 'voiceLines.json'
VOICE, SPEED, LANG = 'bf_emma', 1.0, 'en-gb'
FPS = 60

# Each reply opens with one of her fixed words, as on the desktop.
# act: 'wave' waves while she speaks; 'think' shows her thinking face first.
LINES = [
    {'id': 'hello', 'button': 'Say hello', 'act': 'wave',
     'text': 'Notice. Hello, I am Raphael. I look after this desktop.'},
    {'id': 'today', 'button': 'What’s on today?', 'act': 'think',
     'text': 'Answer. You have two events today. The first is at ten.'},
    {'id': 'calc', 'button': 'Open Calculator', 'act': 'think',
     'text': 'Confirmed. Opened Calculator.'},
    {'id': 'mail', 'button': 'Urgent mail', 'act': 'none',
     'text': 'Warning. An urgent email arrived five minutes ago.'},
]


def envelope(samples: np.ndarray, sr: int) -> list[float]:
    hop = sr // FPS
    n = len(samples) // hop
    rms = np.array([np.sqrt(np.mean(samples[i * hop:(i + 1) * hop] ** 2)) for i in range(n)])
    peak = np.percentile(rms, 98) or 1.0
    return [round(float(min(1.0, v / peak)), 3) for v in rms]


def main() -> None:
    kokoro = Kokoro(str(MODELS / 'kokoro-v1.0.onnx'), str(MODELS / 'voices-v1.0.bin'))
    OUT_AUDIO.mkdir(parents=True, exist_ok=True)
    out = []
    for line in LINES:
        samples, sr = kokoro.create(line['text'], voice=VOICE, speed=SPEED, lang=LANG)
        samples = np.asarray(samples, dtype=np.float32)
        with tempfile.TemporaryDirectory() as tmp:
            wav = Path(tmp) / 'line.wav'
            sf.write(wav, samples, sr)
            mp3 = OUT_AUDIO / f"{line['id']}.mp3"
            subprocess.run(
                ['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-ac', '1', '-b:a', '64k',
                 '-map_metadata', '-1', str(mp3)],
                check=True,
            )
        out.append({**line, 'src': f"/audio/raphael/{line['id']}.mp3",
                    'duration': round(len(samples) / sr, 3), 'fps': FPS, 'level': envelope(samples, sr)})
        print(f"  {line['id']}: {len(samples) / sr:.2f} s, {mp3.stat().st_size // 1024} KB")
    OUT_JSON.write_text(json.dumps({'voice': f'Kokoro {VOICE}', 'lines': out}, ensure_ascii=False) + '\n',
                        encoding='utf-8')
    print(f'wrote {OUT_JSON.relative_to(ROOT)}')


if __name__ == '__main__':
    sys.exit(main())
