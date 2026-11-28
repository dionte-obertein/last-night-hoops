"""Generate the narrator track for an episode and write timing.json (segment lengths follow the voice).
Usage: python3 -I pipeline/voice.py <slug>
Needs models/kokoro-v1.0.onnx and models/voices-v1.0.bin (pipeline/setup.sh downloads them)."""
import sys, os, json, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cfg = json.load(open(os.path.join(ROOT, 'config.json')))
VOICE, SPEED, SR = cfg.get('voice', 'am_puck'), cfg.get('voice_speed', 1.2), 24000
MIN = {'play': 4.8, 'jersey': 4.0, 'trade': 4.8, 'leaders': 4.8, 'hook': 3.0, 'lead': 4.6, 'stat': 3.8, 'quarter': 4.6, 'score': 3.2, 'number': 3.2, 'cta': 3.8}
LEAD = {'hook': 0.35}            # seconds before the first line of a segment (default below)
TAILX = {'play': 0.9, 'trade': 0.7, 'leaders': 0.7, 'jersey': 0.6, 'lead': 0.9, 'quarter': 0.7, 'stat': 0.6, 'cta': 1.6}   # extra hold after the last line so the final graphic lands
GAP, TAIL, DEF_LEAD = 0.1, 0.3, 0.28

slug = sys.argv[1]
S = os.path.join(ROOT, 'stories', slug)
spec = json.load(open(f'{S}/spec.json'))
k = Kokoro(f'{ROOT}/models/kokoro-v1.0.onnx', f'{ROOT}/models/voices-v1.0.bin')

def trim(a, thr=0.008):
    i = np.where(np.abs(a) > thr)[0]
    return a[max(0, i[0] - 200): i[-1] + 1200] if len(i) else a

segs, clips, start = [], [], 0.0
for seg in spec['segments']:
    t = LEAD.get(seg['type'], DEF_LEAD); lines = []
    for ln in seg.get('lines', []):
        say = ln.get('say')
        if not say: lines.append({'t': round(t, 3), 'dur': 0.8}); t += 0.8 + GAP; continue
        a, _ = k.create(say, voice=VOICE, speed=SPEED, lang='en-us'); a = trim(a)
        d = len(a) / SR; lines.append({'t': round(t, 3), 'dur': round(d, 3)})
        clips.append((start + t, a)); t += d + GAP
    dur = round(max(MIN.get(seg['type'], 3.2), t - GAP + TAIL + TAILX.get(seg['type'], 0)), 3)
    segs.append({'type': seg['type'], 'dur': dur, 'lines': lines}); start += dur

json.dump({'segs': segs, 'total': round(start, 3), 'voice': VOICE, 'speed': SPEED}, open(f'{S}/timing.json', 'w'), indent=1)
os.makedirs(f'{S}/build', exist_ok=True)
track = np.zeros(int((start + 0.5) * SR))
for t0, a in clips:
    i = int(t0 * SR); track[i:i + len(a)] += a[:len(track) - i]
sf.write(f'{S}/build/voice.wav', track / max(1e-6, np.abs(track).max()) * 0.9, SR)
print('voice ok, total', round(start, 2), 's', [s['dur'] for s in segs])
