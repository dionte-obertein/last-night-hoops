"""Render an episode to video frames. Usage:
  python3 pipeline/render.py <slug> test <segment>:<t> ...   -> stories/<slug>/build/test/*.jpg
  python3 pipeline/render.py <slug> full                     -> stories/<slug>/build/scenes/s*.mp4 + timeline.json
"""
import sys, base64, json, subprocess, os, time, http.server, threading, functools
from playwright.sync_api import sync_playwright

FPS = 30
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
slug, mode = sys.argv[1], sys.argv[2]
# ---- STYLE GUARD (Dec 1, 2026): no more text-card videos. ----
# Dionte never wants the old flat "jersey card + numbers" look again. Every story must be an animated 3D scene:
# a `play` or `jersey` card, or a hook/stat/number/score card with a `card.scene`. Only the cta and at most ONE
# flat card (lead/quarter/trade/leaders, e.g. a collapse lead-tracker or an off-day trade) are allowed per video.
_spec = json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'stories', slug, 'spec.json')))
_is3d = lambda g: g['type'] in ('play', 'jersey') or bool((g.get('card') or {}).get('scene'))
_flat = [i for i, g in enumerate(_spec['segments']) if g['type'] != 'cta' and not _is3d(g)]
_hook = _spec['segments'][0]
if not _is3d(_hook) or len(_flat) > 1:
    sys.exit(f'STYLE GUARD FAILED: hook must be a 3D scene and at most 1 flat card is allowed (flat segments: {_flat}). '
             'Add card.scene (see RUNBOOK "3D scenes") or use play/jersey cards. Do NOT post the old text-card style.')
B = os.path.join(ROOT, 'stories', slug, 'build'); os.makedirs(B, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT))
port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
chrome = next((p for p in ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'] if os.path.exists(p)), None)

with sync_playwright() as p:
    kw = dict(headless=True)
    if chrome: kw['executable_path'] = chrome
    b = p.chromium.launch(**kw)
    pg = b.new_page(viewport={'width': 540, 'height': 960})
    pg.on('console', lambda m: None if '404' in m.text else print('console:', m.text))
    pg.on('pageerror', lambda e: print('pageerror:', e))
    pg.goto(f'http://127.0.0.1:{port}/index.html?story={slug}')
    pg.wait_for_function('window.READY === true', timeout=120000)
    scenes = pg.evaluate('window.SCENES')
    json.dump({'scenes': scenes, 'cues': pg.evaluate('window.CUES')}, open(f'{B}/timeline.json', 'w'), indent=1)
    if mode == 'test':
        os.makedirs(f'{B}/test', exist_ok=True)
        for spec in sys.argv[3:]:
            si, t = spec.split(':'); si = int(si); t = float(t)
            d = pg.evaluate(f'window.renderFrame({si},{t},{int(t*FPS)})')
            open(f'{B}/test/s{si}_{t:.2f}.jpg', 'wb').write(base64.b64decode(d.split(',')[1]))
        print('scenes', [(s['name'], round(s['dur'], 2)) for s in scenes])
    else:
        os.makedirs(f'{B}/scenes', exist_ok=True)
        for si in range(len(scenes)):
            n = round(scenes[si]['dur'] * FPS)
            tmp, final = f'{B}/scenes/tmp_{si}.mp4', f'{B}/scenes/s{si}.mp4'
            if '--resume' in sys.argv and os.path.exists(final): print('segment', si, 'already rendered, skipping', flush=True); continue
            ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'mjpeg', '-i', '-',
                                   '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', str(FPS), tmp], stdin=subprocess.PIPE)
            t0 = time.time()
            for f in range(n):
                d = pg.evaluate(f'window.renderFrame({si},{f/FPS},{f})')
                ff.stdin.write(base64.b64decode(d.split(',')[1]))
            ff.stdin.close()
            if ff.wait() == 0: os.replace(tmp, final)
            print('segment', si, scenes[si]['name'], n, 'frames', f'{time.time()-t0:.1f}s', flush=True)
        with open(f'{B}/scenes/list.txt', 'w') as fh:
            for si in range(len(scenes)): fh.write(f"file 's{si}.mp4'\n")
    b.close()
