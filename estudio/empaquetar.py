"""Junta los cientos de WAV de la librería en unas pocas tiras, para publicarla y cargarla rápido.

    python estudio/empaquetar.py LIBRERIA SALIDA

LIBRERIA es lo que dejó libreria.py. SALIDA queda con libreria.json y p/*.flac (sin pérdida, un tercio del peso): cada tira tiene
los sonidos uno atrás del otro, y "paq" dice en qué tira, cuadro y largo está cada uno.
"""
import json, sys
from collections import defaultdict
from pathlib import Path
import soundfile as sf, numpy as np

TOPE = 6_000_000  # bytes por tira, antes de comprimir
de, a = map(Path, sys.argv[1:3]); (a / 'p').mkdir(parents=True, exist_ok=True); lib = json.loads((de / 'libreria.json').read_text())
grupos = defaultdict(list)
for s in lib['sonidos']: grupos[s['f'].split('/')[1].split('-')[0]].append(s['f'])
for i in lib['instrumentos']: grupos[i['id']] += [f for z in i['zonas'] for f in z[1:]]
paq = {}
def cerrar(nombre, canales, L):
    if not L: return
    f = f'p/{nombre}-{canales}.flac'; p = 0
    for r, x in L: paq[r] = [f, p, len(x), canales]; p += len(x)
    sf.write(a / f, np.concatenate([x for _, x in L]), 44100, format='FLAC', subtype='PCM_16', compression_level=1.0)
for g, F in grupos.items():
    tiras = {1: [0, 0, []], 2: [0, 0, []]}
    for r in dict.fromkeys(F):
        x, sr = sf.read(de / r, dtype='int16', always_2d=True); assert sr == 44100, r; c = x.shape[1]; t = tiras[c]
        if t[1] and t[1] + x.nbytes > TOPE: cerrar(f'{g}{t[0]}', c, t[2]); tiras[c] = t = [t[0] + 1, 0, []]
        t[1] += x.nbytes; t[2].append((r, x))
    for c, t in tiras.items(): cerrar(f'{g}{t[0]}', c, t[2])
lib['paq'] = paq; (a / 'libreria.json').write_text(json.dumps(lib, ensure_ascii=False, separators=(',', ':')))
T = list((a / 'p').iterdir()); print(len(paq), 'sonidos en', len(T), 'tiras,', round(sum(t.stat().st_size for t in T) / 1e6), 'MB')
