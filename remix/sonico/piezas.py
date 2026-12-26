"""Piezas sueltas para la versión editable: cada golpe, loop, toma y efecto en su propio archivo, sin mezclar.

    python remix/sonico/piezas.py CARPETA_DEL_REMIX SALIDA      (después de delectrico.py; usa también imp/kick.f32)

SALIDA queda con los FLAC y piezas.json: qué es cada uno y en qué compás del remix oficial va."""
import sys, json, subprocess
from pathlib import Path
import numpy as np, soundfile as sf
BASE, SAL = Path(sys.argv[1]), Path(sys.argv[2]); SAL.mkdir(parents=True, exist_ok=True); REMIX = Path(__file__).resolve().parent.parent; sys.path.insert(0, str(REMIX))
f = (REMIX / 'delectrico.py').read_text(); sys.argv = ['x', 'x', str(BASE), '0']; __file__ = str(REMIX / 'delectrico.py'); exec(compile(f.split('# ---------- 2. lo que tiene tono')[0], 'delectrico', 'exec')); import motor
rng = motor.rng = np.random.default_rng(23); D = np.random.default_rng(1); R = dict(golpes={}, tomas={}, efectos=[])
def guardar(n, x, pico=None):
    x = np.atleast_2d(x); x = x / np.abs(x).max() * pico if pico else x; mono = x.shape[0] == 1 or np.abs(x[0] - x[1]).max() < 1e-4; x = x[:1] if mono else x
    q = np.clip(np.round(x.T * 32767 + D.random(x.T.shape) - D.random(x.T.shape)), -32768, 32767).astype('<i2'); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', '44100', '-ac', str(q.shape[1]), '-i', '-', '-compression_level', '8', str(SAL / f'{n}.flac')], input=q.tobytes(), check=True); return f'{n}.flac'
leer = lambda k: sf.read(BASE / f'pista_{k}.flac', always_2d=True)[0].T
def golpe(x, b, seg): i = int(round(b * B)); y = x[:, i:i + int(seg * SR)].copy(); y[:, -300:] *= np.linspace(1, 0, 300); return y
k = np.fromfile('imp/kick.f32', 'f4').reshape(-1, 2)[round(.018 * SR):].T; R['golpes']['kick'] = guardar('kick', golpe(k, 80, .47), .89)
R['golpes']['palma'] = guardar('palma', golpe(leer('palmas'), 80.25, .4), .89)
R['golpes']['abierto'] = guardar('platillo-abierto', corte(platillo(.22, .07, .7), 9000, 'low', 2), .89); R['golpes']['cerrado'] = guardar('platillo-cerrado', corte(shaker(), 8000, 'low', 2), .89)
x = leer('loop'); R['golpes'].update({n: guardar(n, x[:, int(round(b * B)):int(round((b + 4) * B))], .89) for n, b in (('loop-a', 32), ('loop-b', 76))})
# tomas largas: solo los tramos con sonido
for id in ('voz', 'guitarra', 'cortes'):
    x = leer(id); x = x / np.abs(x).max() * .89; E = [np.abs(x[:, int(i * B / 4):int((i + 1) * B / 4)]).max(initial=0) for i in range(BARS * 4)]; T = []
    for i, e in enumerate(E):
        if e > .002: (T[-1].__setitem__(1, i + 1) if T and i - T[-1][1] < 4 else T.append([i, i + 1]))
    L = R['tomas'][id] = []
    for n, (a, b) in enumerate(t for t in T if max(E[t[0]:t[1]]) > .02):
        i = int(round(a * B / 4)); L.append(dict(f=guardar(f'{id}-{n + 1}', x[:, i:int(round(b * B / 4))]), a=a, b=b, cero=a * B / 4 / SR - i / SR))
# efectos: en vez de sumarlos en una pista, se anota cada uno con su lugar
visto = {}
def poner(k, x, bar, paso=0, g=1.0):
    if k != 'efectos': return
    q = sys._getframe(1); n = q.f_code.co_name; x = np.atleast_2d(x); R['efectos'].append([n if n in ('subida', 'reves', 'impacto', 'bajada') else 'soplo' if paso else 'cine', bar + paso / 16, x, g])
ritmo(); L = []; J = R['efectos']; i = 0
while i < len(J):
    t, b, x, g = J[i]; x = np.broadcast_to(x, (2, x.shape[1])) * g
    while i + 1 < len(J) and J[i + 1][0] == t and abs(J[i + 1][1] - b) < 1e-6 and t in ('subida', 'impacto'): y = np.broadcast_to(J[i + 1][2], (2, J[i + 1][2].shape[1])) * J[i + 1][3]; m = max(x.shape[1], y.shape[1]); x = np.pad(x, ((0, 0), (0, m - x.shape[1]))) + np.pad(y, ((0, 0), (0, m - y.shape[1]))); i += 1
    p = np.abs(x).max(); c = (t, round(x.shape[1] / SR, 2))
    if c not in visto: visto[c] = guardar(f'{t}-{len(visto) + 1}', x, .89)
    L.append(dict(t=t, b=b, f=visto[c], gan=round(20 * np.log10(p / .89), 2), d=x.shape[1] / B)); i += 1
R['efectos'] = L; (SAL / 'piezas.json').write_text(json.dumps(R)); print({k: [(q['a'] / 4, q['b'] / 4) for q in v] for k, v in R['tomas'].items()}); print(len(L), 'efectos en', len(visto), 'sonidos'); print([(q['t'], q['b'], q['gan'], round(q['d'], 1)) for q in L][:12])
