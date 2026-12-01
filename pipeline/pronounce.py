"""Swap real player/coach names for spoken respellings before narration (pipeline/pronunciations.json).
spec.json 'say' lines keep REAL spellings; this runs inside voice.py, so every name is said right every time.
Longest names first (so "Giannis Antetokounmpo" wins over "Giannis"); whole words only; possessive 's kept."""
import json, os, re
_P = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pronunciations.json')
_N = json.load(open(_P, encoding='utf-8'))['names']
_KEYS = sorted(_N, key=len, reverse=True)
_RX = re.compile(r'(?<![\w-])(' + '|'.join(re.escape(k) for k in _KEYS) + r')(?![\w-])')

def say(text):
    return _RX.sub(lambda m: _N[m.group(1)], text)

if __name__ == '__main__':
    import sys
    print(say(' '.join(sys.argv[1:]) or "Giannis Antetokounmpo had 22 and 23, and Jokic's triple-double beat Luka Doncic."))
