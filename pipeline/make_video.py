"""One command: voice -> render -> music/sfx -> mix -> videos/<slug>.mp4 (+ .jpg cover)
Usage: python3 pipeline/make_video.py <slug>   (add --mix-only to skip voice + render, --resume to keep already-rendered segments after a crash/timeout)"""
import sys, os, subprocess
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
slug = sys.argv[1]
B = f'{ROOT}/stories/{slug}/build'
def run(*a): print('>>', ' '.join(a), flush=True); subprocess.run(a, check=True, cwd=ROOT)

if '--mix-only' not in sys.argv:
    run('python3', '-I', 'pipeline/voice.py', slug)
    run('python3', 'pipeline/render.py', slug, 'full', *(['--resume'] if '--resume' in sys.argv else []))
run('python3', '-I', 'pipeline/sfx.py', slug)
run('ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', f'{B}/scenes/list.txt', '-c', 'copy', f'{B}/silent.mp4')
os.makedirs(f'{ROOT}/videos', exist_ok=True)
final = f'{ROOT}/videos/{slug}.mp4'
fc = ('[3:a]aresample=44100,pan=stereo|c0=c0|c1=c0,highpass=f=80,equalizer=f=3200:t=q:w=1.2:g=3,'
      'acompressor=threshold=-20dB:ratio=3.5:attack=4:release=100:makeup=5,asplit=2[vo][sc];'
      '[1:a]volume=0.42[mus];[mus][sc]sidechaincompress=threshold=0.05:ratio=5:attack=15:release=250:makeup=1[duck];'
      '[2:a]volume=0.75[fx];'
      '[duck][fx][vo]amix=inputs=3:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=9[a]')
run('ffmpeg', '-y', '-loglevel', 'error', '-i', f'{B}/silent.mp4', '-i', f'{B}/music.wav', '-i', f'{B}/sfx.wav', '-i', f'{B}/voice.wav',
    '-filter_complex', fc, '-map', '0:v', '-map', '[a]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-maxrate', '3500k', '-bufsize', '7000k', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', final)
run('ffmpeg', '-y', '-loglevel', 'error', '-ss', '1.2', '-i', final, '-frames:v', '1', '-q:v', '3', f'{ROOT}/videos/{slug}.jpg')
d = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', final], capture_output=True, text=True).stdout.strip()
print('DONE', final, f'{os.path.getsize(final)/1e6:.1f} MB', d, 's')
