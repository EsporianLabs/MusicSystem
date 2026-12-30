"""Busca, cerca de cada compás donde se parte la voz de Love Me, el punto más silencioso. Uso: python cortes.py CARPETA (con voz.wav a 80,5 BPM)."""
import json, sys
from pathlib import Path
import numpy as np, soundfile as sf
D = Path(sys.argv[1]); x, sr = sf.read(D / 'voz.wav', always_2d=True); x = x.mean(1); h, w, P = int(.01 * sr), int(.05 * sr), 60 / 80.5
c = np.cumsum(np.r_[0, x ** 2]); i = np.arange(0, len(c) - w, h); r = c[i + w] - c[i]; sal = {'0': .4}      # el tema arranca con un pulso de aire
for k in (4, 12, 16.5, 20, 36, 44, 52, 68, 84, 88.3):
    a, b = (int((1 + 4 * k + d) * P / .01) for d in (-1.6, .5)); sal[f'{k:g}'] = round((a + int(np.argmin(r[a:b])) + 2.5) * .01 / P, 3)      # en pulsos del original
(D / 'cortes.json').write_text(json.dumps(sal)); print(sal)
