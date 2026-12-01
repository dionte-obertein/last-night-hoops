"""Synthesize the music bed + sound effects from build/timeline.json (all generated, nothing licensed).
Writes build/music.wav (beat) and build/sfx.wav (hits). Usage: python3 -I pipeline/sfx.py <slug>"""
import sys, os, json, wave, numpy as np
from scipy.signal import lfilter, butter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B = os.path.join(ROOT, 'stories', sys.argv[1], 'build')
SR = 44100
tl = json.load(open(f'{B}/timeline.json'))
dur = sum(s['dur'] for s in tl['scenes'])
N = int(dur * SR) + SR
rng = np.random.default_rng(11)

def tt(sec): return np.arange(int(sec * SR)) / SR
def noise(sec): return rng.standard_normal(int(sec * SR))
def lp(x, f): b, a = butter(2, min(0.99, f / (SR / 2)), 'low'); return lfilter(b, a, x)
def hp(x, f): b, a = butter(2, min(0.99, f / (SR / 2)), 'high'); return lfilter(b, a, x)
def bp(x, lo, hi): b, a = butter(2, [lo / (SR / 2), hi / (SR / 2)], 'band'); return lfilter(b, a, x)
def env(n, att, rel): t = np.arange(n) / SR; return np.minimum(1, t / max(att, 1e-4)) * np.exp(-t / rel)
def norm(x): return x / max(1e-9, np.abs(x).max())
def add(buf, t, sig, gain=1.0, pan=0.0):
    i = int(t * SR); n = min(len(sig), len(buf) - i)
    if n <= 0 or i < 0: return
    buf[i:i + n, 0] += sig[:n] * gain * (1 - max(0, pan)); buf[i:i + n, 1] += sig[:n] * gain * (1 + min(0, pan))

# ---------- drum kit ----------
def kick():
    t = tt(0.45); f = 48 + 140 * np.exp(-t * 30); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.001, 0.16) * 1.1
def clap():
    s = np.zeros(int(0.3 * SR))
    for k, d in enumerate([0, 0.011, 0.022]): i = int(d * SR); n = int(0.25 * SR) - i; s[i:i + n] += bp(noise(0.25), 900, 3500)[:n] * env(n, 0.0005, 0.06 if k == 2 else 0.012)
    return s * 0.9
def hat(o=False): n = 0.18 if o else 0.05; return hp(noise(n), 7000) * env(int(n * SR), 0.0005, 0.05 if o else 0.012) * 0.5
def sub808(freq, sec):
    t = tt(sec); return np.tanh(np.sin(2 * np.pi * freq * t) * 1.6) * env(len(t), 0.003, sec * 0.55)
K, C, HH, OH = kick(), clap(), hat(), hat(True)

music = np.zeros((N, 2))
BPM = 145; step = 60 / BPM / 4  # 16th note
ROOTS = [55.0, 55.0, 43.65, 49.0]  # A1 A1 F1 G1
cta_start = sum(s['dur'] for s in tl['scenes'][:-1]) if tl['scenes'][-1]['name'] == 'cta' else dur
outro_cut = dur - 1.1
t0, bar = 0.0, 0
while t0 < dur:
    for st in range(16):
        t = t0 + st * step
        if t >= outro_cut: break
        if st in (0, 10) or (bar % 2 == 1 and st == 7): add(music, t, K, 0.9)
        if st in (0, 10): add(music, t, sub808(ROOTS[bar % 4], step * (10 if st == 0 else 6)), 0.55)
        if st == 8: add(music, t, C, 0.55, 0.05)
        if st % 2 == 0: add(music, t, HH, 0.35 if st % 4 else 0.45, -0.25)
        if bar % 2 == 1 and st >= 12: add(music, t + step / 2, HH, 0.25, -0.25)
        if st == 14 and bar % 4 == 3: add(music, t, OH, 0.3, 0.3)
    # minor stab pad on each bar
    f = ROOTS[bar % 4] * 4; tp = tt(step * 4)
    stab = sum(np.sign(np.sin(2 * np.pi * f * r * tp)) for r in (1, 1.189, 1.498)) * env(len(tp), 0.002, 0.09)
    if t0 < outro_cut: add(music, t0, lp(stab, 2400) * 0.05, 1, 0.2)
    t0 += 16 * step; bar += 1
# filter out the beat during the CTA follow line, then a final boom
fade = np.ones(N); i0 = int(cta_start * SR); fade[i0:] = np.linspace(1, 0.35, N - i0)
music *= fade[:, None]

# ---------- sfx ----------
sfx = np.zeros((N, 2))
def slam():
    t = tt(1.4); f = 40 * (1 + 2.2 * np.exp(-t * 22)); boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.001, 0.35)
    crack = hp(noise(1.4), 1500) * env(len(t), 0.0005, 0.03); return boom * 1.1 + crack * 0.5
def whoosh(sec=0.35):
    t = tt(sec); n = noise(sec); sweep = np.array([lp(n[i:i + 2205], 300 + 6000 * (i / len(n))) for i in range(0, len(n), 2205)], dtype=object)
    y = np.concatenate(list(sweep))[:len(t)]; return norm(y) * np.sin(np.pi * t / sec) ** 2
def stampfx(): t = tt(0.5); return np.sin(2 * np.pi * 90 * t) * env(len(t), 0.001, 0.09) + bp(noise(0.5), 1500, 5000) * env(len(t), 0.0005, 0.02) * 0.8
def ticks(sec):
    y = np.zeros(int((sec + 0.05) * SR)); click = bp(noise(0.02), 2000, 8000) * env(int(0.02 * SR), 0.0002, 0.004)
    tt_ = 0.0
    while tt_ < sec: i = int(tt_ * SR); y[i:i + len(click)] += click; tt_ += 0.045 + 0.06 * (tt_ / sec) ** 2
    return y
def drop():
    t = tt(1.0); f = 900 * np.exp(-t * 3.2) + 60; return np.sin(2 * np.pi * np.cumsum(f) / SR) * 0.35 * np.minimum(1, (1.0 - t) / 0.2) + lp(noise(1.0), 400) * env(len(t), 0.05, 0.5) * 0.4
def buzzer():
    t = tt(0.7); s = np.sign(np.sin(2 * np.pi * 233 * t)) + 0.7 * np.sign(np.sin(2 * np.pi * 311 * t)); return lp(s, 1800) * np.minimum(1, t / 0.01) * np.clip((0.7 - t) / 0.05, 0, 1) * 0.35
def hit(): t = tt(0.6); f = 70 * (1 + np.exp(-t * 25)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.001, 0.15)

def roar(sec=2.2):  # crowd eruption: band-limited noise, fast swell, long tail, a little flutter
    t = tt(sec); n = bp(noise(sec), 250, 3200) + 0.5 * bp(noise(sec), 900, 5000)
    return n * np.minimum(1, t / 0.12) * np.exp(-np.maximum(0, t - 0.35) / 0.9) * (1 + 0.15 * np.sin(2 * np.pi * 5.5 * t)) * 0.6
def murmur(sec):  # arena bed
    t = tt(sec); return bp(noise(sec), 200, 1800) * (0.8 + 0.2 * np.sin(2 * np.pi * 0.23 * t)) * 0.35
def squeak():
    t = tt(0.09); f = 2300 + 9000 * t; s = np.sin(2 * np.pi * np.cumsum(f) / SR) + 0.4 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    return s * env(len(t), 0.004, 0.035) * 0.5
def swat():
    t = tt(0.4); return (lp(noise(0.4), 900) * 2 + np.sin(2 * np.pi * 120 * t)) * env(len(t), 0.001, 0.06)
WH, SL, ST, DR, BZ, HT = whoosh(), slam(), stampfx(), drop(), buzzer(), hit()
RO, SQ, SW = roar(), squeak(), swat()
for c in tl['cues']:
    t, ty = c['t'], c['type']
    if ty == 'whoosh': add(sfx, t - 0.12, WH, 0.45)
    elif ty == 'slam': add(sfx, t, SL, 0.8); add(sfx, t - 0.25, WH, 0.25)
    elif ty == 'stamp': add(sfx, t, ST, 0.6)
    elif ty == 'ticks': add(sfx, t, ticks(c.get('len', 0.6)), 0.5)
    elif ty == 'drop': add(sfx, t, DR, 0.5)
    elif ty == 'buzzer': add(sfx, t, BZ, 0.45)
    elif ty == 'hit': add(sfx, t, HT, 0.6)
    elif ty == 'swish': add(sfx, t, hp(noise(0.35), 3000) * env(int(0.35 * SR), 0.01, 0.08), c.get('gain', 0.5))
    elif ty == 'roar': add(sfx, t, RO, c.get('gain', 0.45))
    elif ty == 'squeak': add(sfx, t, SQ, 0.35, pan=(hash(str(t)) % 7 - 3) / 6)
    elif ty == 'swat': add(sfx, t, SW, 0.7)
    elif ty == 'crowd': add(sfx, t, murmur(c.get('len', 3)), c.get('gain', 0.12))
add(sfx, outro_cut, SL, 0.6)

def write(name, buf):
    buf = buf[:int(dur * SR)]; buf = np.tanh(buf * 1.05); buf = buf / max(1e-9, np.abs(buf).max()) * 0.95
    with wave.open(f'{B}/{name}', 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((buf * 32767).astype('<i2').tobytes())
write('music.wav', music); write('sfx.wav', sfx)
print('audio ok', round(dur, 2))
