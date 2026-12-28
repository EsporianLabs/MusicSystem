"""Junta el audio renderizado, lo lleva a unos -11 LUFS con techo de -1 dB y arma los archivos de archivo.html.
Uso: python publicar.py CARPETA SALIDA [primera.mp3]     CARPETA: <version>_*.f32 y <version>.zip de armar.js"""
import json, subprocess, sys, zipfile, zlib
from pathlib import Path
import numpy as np, pyloudnorm
from numba import njit
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import resample_poly
D, S = map(Path, sys.argv[1:3]); SR = 44100; med = pyloudnorm.Meter(SR)
for d in 'mpt': (S / d).mkdir(parents=True, exist_ok=True)
A, O = {}, {}
def onda(x): q = np.abs(x).max(0); n = 600; r = np.array([np.sqrt((x[:, i * len(q) // n:(i + 1) * len(q) // n] ** 2).mean()) for i in range(n)]); return dict(d=round(len(q) / SR, 2), o=[int(v) for v in np.minimum(100, r / r.max() * 100)])
def real(x):      # pico entre muestras, solo alrededor de los picos altos
    q = np.abs(x).max(0); m = q[:len(q) // 4410 * 4410].reshape(-1, 4410).max(1); return max(20 * np.log10(np.abs(resample_poly(x[:, max(0, i * 4410 - 64):(i + 1) * 4410 + 64], 4, 1, axis=1)).max()) for i in np.argsort(-m)[:60])
def sonoridad(x): return med.integrated_loudness(x.T)
@njit
def soltar(g, k):
    e = 1.
    for i in range(len(g)): e = g[i] if g[i] < e else min(g[i], 1 - (1 - e) * k); g[i] = e
    return g
def limitar(x, techo=.86, ms=.003):
    # mira 3 ms para adelante, baja justo lo que hace falta y suelta en 90 ms: los golpes no aplastan lo que viene atrás
    n = int(ms * SR); g = np.minimum(1, techo / np.maximum(np.abs(x).max(0), 1e-9)); g = soltar(minimum_filter1d(g, 2 * n + 1), np.exp(-1 / (.09 * SR))); g = uniform_filter1d(g, n); return np.clip(x * g, -techo, techo), g
for i, v in enumerate(('afterlife', 'hansen', 'mind')):
    x = np.concatenate([np.fromfile(f, '<f4') for f in sorted(D.glob(f'{v}_*.f32'))]).reshape(-1, 2).T; g = -11 - sonoridad(x)
    for _ in range(4):
        y, red = limitar(x * 10 ** (g / 20)); l = sonoridad(y)
        if abs(l + 11) < .15: break
        g += -11 - l
    y *= min(1, 10 ** ((-1 - real(y)) / 20)); print(v, f'{sonoridad(y):.1f} LUFS, pico real {real(y):.1f} dB, el limitador baja hasta {-20 * np.log10(red.min()):.1f} dB y trabaja el {(red < .84).mean() * 100:.0f} % del tiempo más de 1,5 dB', flush=True)
    z = zipfile.ZipFile(D / f'{v}.zip'); p = json.loads(z.read('proyecto.json')); n = p['n']
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '320k', '-metadata', f'title={n}', str(S / f'm/{v}.mp3')], input=y.T.astype('<f4').tobytes(), check=True)
    (S / f'p/{v}.json').write_bytes(z.read('proyecto.json')); a, o, t = [], 0, b''
    for f in z.namelist():
        if f.startswith('audios/'): b = z.read(f); a.append([f[7:], len(b), zlib.crc32(b), i, o]); t += b; o += len(b)
    (S / f't/{i}.flac').write_bytes(t); A[v] = dict(n=n, bpm=p['bpm'], partes=[[m['b'] / 4, m['n']] for m in p['marcas']], a=a); O[v] = onda(y)
if len(sys.argv) > 3:
    b = Path(sys.argv[3]).read_bytes(); (S / 'm/primera.mp3').write_bytes(b); x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[3], '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-'], capture_output=True, check=True).stdout, '<f4').reshape(-1, 2).T
    O['primera'] = onda(x); A['primera'] = dict(n='Love Me - primera versión', bpm=125, a=[], partes=[[0, 'Entrada'], [32, 'Voz sola'], [38, 'Gancho'], [56, 'Groove'], [62, 'Verso'], [78, 'Sube'], [90, 'Drop 1'], [114, 'Verso 2'], [122, 'Quiebre'], [136, 'Crece'], [148, 'Drop 2 con voz'], [172, 'A capela'], [178, 'Drop final'], [202, 'Salida']])
(S / 'archivo.json').write_text(json.dumps(A, ensure_ascii=False)); (S / 'ondas.json').write_text(json.dumps(O)); (S / 'index.html').write_text((Path(__file__).parent / 'archivo.html').read_text())
