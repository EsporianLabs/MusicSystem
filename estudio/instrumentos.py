"""Suma guitarras, vientos y cuerdas grabados nota por nota a una librería ya empaquetada (la que deja empaquetar.py).

    python estudio/instrumentos.py FUENTES LIBRERIA

FUENTES: una carpeta con estos repositorios clonados, todos de dominio público (CC0):
    github.com/freepats/electric-guitar-FSBS-clean, -jazz y -dist1, freepats/spanish-classical-guitar, freepats/electric-bass-YR,
    github.com/sgossner/VSCO-2-CE, github.com/sgossner/VCSL, github.com/NeoSoundFonts/SP-Bamboo-Flute
Los que soplan o se frotan llevan un tramo que se repite, buscado nota por nota donde la onda coincide: así sostienen lo que haga falta.
Se puede correr de nuevo: reemplaza los instrumentos que tengan el mismo nombre."""
import json, re, sys
from concurrent.futures import ProcessPoolExecutor
from math import gcd
from pathlib import Path
import numpy as np, soundfile as sf
from scipy.signal import resample_poly, butter, sosfilt
from scipy.ndimage import uniform_filter1d
SR = 44100; FU, LIB = map(Path, sys.argv[1:3]); NOTA = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
FP, VS, VC, NN = 'electric-guitar-FSBS-', 'VSCO-2-CE/', 'VCSL/Aerophones/', r'([A-G]#?)(-?\d)'
# nombre, familia, palabras para buscar, carpeta, patrón, seg, separación mínima entre notas, forma, licencia
#   forma: 'suelta' (se apaga sola), 'sigue' (se repite, mono) o 'ancha' (se repite, estéreo)
L = [
    ('Guitarra eléctrica limpia', 'Guitarras', 'electrica limpia indie arpegio', FP + 'clean/samples/bridge', rf'^{NN}_s\d_01', 6, 3, 'suelta', 'fsbs'),
    ('Guitarra eléctrica cálida', 'Guitarras', 'electrica jazz suave deep', FP + 'jazz/samples/bridge', rf'^{NN}_s\d_01', 6, 3, 'suelta', 'fsbs'),
    ('Guitarra eléctrica con distorsión', 'Guitarras', 'electrica rock sucia', FP + 'dist1/samples/bridge', rf'^{NN}_s\d_01', 6, 3, 'suelta', 'fsbs'),
    ('Guitarra infinita', 'Guitarras', 'electrica ambiente pad colchon ebow etereo', FP + 'clean/samples/bridge', rf'^{NN}_s\d_(01|02)', 5, 3, 'ancha', 'fsbs'),
    ('Muro de guitarras', 'Guitarras', 'electrica distorsion epico pad colchon', FP + 'dist1/samples/bridge', rf'^{NN}_s\d_(01|02)', 5, 3, 'ancha', 'fsbs'),
    ('Guitarra española', 'Guitarras', 'criolla nylon intimo', 'spanish-classical-guitar/samples', rf'^{NN}\.', 4, 4, 'suelta', 'esp'),
    ('Bajo eléctrico', 'Guitarras', 'bajo pua rock', 'electric-bass-YR/samples/pick', r'^([A-G]#?)(\d?)\.', 4, 2, 'suelta', 'bajo'),
    ('Flauta traversa', 'Vientos', 'viento flauta etereo', VS + 'Woodwinds/Flute/susvib', rf'_{NN}_v1_1', 5, 2, 'sigue', 'vsco'),
    ('Flauta de bambú', 'Vientos', 'viento flauta oriental organico', 'SP-Bamboo-Flute/samples', r'^BambooFlute (07[2-9]|082|08[4-9])L\.', 4, 2, 'sigue', 'bambu'),
    ('Flauta dulce', 'Vientos', 'viento flauta folk', VC + 'Edge-blown Aerophones/Baroque Tenor Recorder/SusVib', rf'_{NN}_rr1', 5, 2, 'sigue', 'vcsl'),
    ('Ocarina', 'Vientos', 'viento flauta organico', VC + 'Edge-blown Aerophones/Ocarina, Typical/Sustains/SusVib', rf'_{NN}\.', 5, 2, 'sigue', 'vcsl'),
    ('Clarinete', 'Vientos', 'viento madera calido', VS + 'Woodwinds/Clarinet/susLong', rf'_{NN}_v2', 5.5, 2, 'sigue', 'vsco'),
    ('Oboe', 'Vientos', 'viento madera cine triste', VS + 'Woodwinds/Oboe/Vib', rf'_{NN}_v3', 5.5, 2, 'sigue', 'vsco'),
    ('Fagot', 'Vientos', 'viento madera grave', VS + 'Woodwinds/Bassoon/vib', rf'_{NN}_v2_1', 5.5, 2, 'sigue', 'vsco'),
    ('Saxo soprano', 'Vientos', 'viento saxo', VC + 'Reed Aerophones/Saxello/Vibrato', rf'_{NN}_vl', 5, 2, 'sigue', 'vcsl'),
    ('Saxo tenor', 'Vientos', 'viento saxo deep house', VC + 'Reed Aerophones/Tenor Saxophone/Vibrato', rf'_{NN}_var', 5, 3, 'sigue', 'vcsl'),
    ('Trompeta', 'Vientos', 'viento metal epico', VS + 'Brass/Trumpet/susvib', rf'_{NN}_v2', 5, 2, 'sigue', 'vsco'),
    ('Trompeta con sordina', 'Vientos', 'viento metal jazz intimo', VS + 'Brass/Trumpet/harmonM-sus', rf'_{NN}_v3', 5, 2, 'sigue', 'vsco'),
    ('Corno francés', 'Vientos', 'viento metal cine epico zimmer', VS + 'Brass/F Horn/sus', rf'_{NN}_v2', 5.5, 2, 'sigue', 'vsco'),
    ('Trombón', 'Vientos', 'viento metal cine', VS + 'Brass/Tenor Trombone/vib', rf'_{NN}_v1_1', 5, 2, 'sigue', 'vsco'),
    ('Armónica', 'Vientos', 'viento folk blues', VC + 'Free Aerophones/Harmonica-Hohner-Super64/Sustains/Vib', rf'_{NN}\.', 5, 2, 'sigue', 'vcsl'),
    ('Violines', 'Cuerdas', 'arco cine emotivo real pad', VS + 'Strings/Violin Section/susVib', rf'_{NN}_v2', 5.5, 3, 'ancha', 'vsco'),
    ('Violines temblando', 'Cuerdas', 'arco cine tension tremolo', VS + 'Strings/Violin Section/Trem', rf'_{NN}_v2', 5.5, 3, 'ancha', 'vsco'),
    ('Violas', 'Cuerdas', 'arco cine calido real pad', VS + 'Strings/Viola Section/susvib', rf'_{NN}_v2_1', 5.5, 3, 'ancha', 'vsco'),
    ('Violín solo', 'Cuerdas', 'arco triste emotivo', VS + 'Strings/Solo Violin/Arco Vib', rf'_{NN}_f\.', 6, 3, 'sigue', 'vsco'),
]
CREDITO = dict(fsbs='Electric Guitar FSBS, FreePats, CC0', esp='Spanish Classical Guitar, FreePats, CC0', bajo='Electric Bass YR, FreePats, CC0', bambu='Bamboo Flute, Simone Piervergili, CC0', vsco='VSCO 2 Community Edition, Versilian Studios, CC0', vcsl='Versilian Community Sample Library, CC0')
FAM = {'Guitarras': 'Dan Tranh|Salterio punteado|Arpa', 'Cuerdas': 'Salterio con arco|Chelos.*', 'Teclas': 'Piano.*|Clavisinte|Órgano.*', 'Campanitas': 'Vibráfono.*|Marimba|Balafón|Glockenspiel|Campanas.*|Kalimba|Copas.*'}
plano = lambda n: re.sub(r'[^a-z0-9]+', '-', n.lower().translate(str.maketrans('áéíóúñ', 'aeioun'))).strip('-')
rms = lambda x: float(np.sqrt((x ** 2).mean()) + 1e-9)

def leer(p, seg):
    x, sr = sf.read(p, always_2d=True); x = x.T.astype(float)
    if sr != SR: g = gcd(sr, SR); x = resample_poly(x, SR // g, sr // g, axis=1)
    x = sosfilt(butter(2, 32, 'high', fs=SR, output='sos'), x); m = np.abs(x).max(0); i = max(0, int(np.argmax(m > .03 * m.max())) - 60); return x[:, i:i + int(seg * SR)].copy()
def altura(x, cerca):
    """La nota que suena, cerca de la letra que dice el archivo y en cualquier octava. Mira varios tramos para que el vibrato no la mueva."""
    R = []; y0 = x.mean(0)
    for t in np.arange(.25, max(.3, min(3., len(y0) / SR - .4)), .25):
        y = y0[int(t * SR):int((t + .35) * SR)]; y = (y - y.mean()) * np.hanning(len(y)); n = 2 ** 16; a = np.fft.irfft(np.abs(np.fft.rfft(y, n)) ** 2)[:SR // 26]; a /= a[0] + 1e-12
        c = np.arange(SR // 2600, len(a) - 1); c = c[(a[c] > a[c - 1]) & (a[c] >= a[c + 1])]
        if len(c): c = c[np.argmax(a[c] > .88 * a[c].max())]; c = c + .5 * (a[c - 1] - a[c + 1]) / (a[c - 1] - 2 * a[c] + a[c + 1]); R.append(69 + 12 * np.log2(SR / c / 440))
    if not R: return None
    R = np.array(R); d = (R - cerca + 6) % 12 - 6; e = float(np.median(d)); return float(np.median(np.round((R - cerca - d) / 12))) * 12 + cerca, (e if abs(e) < 1.2 else 0.)
def emparejar(x, a, v=.33, tope=6):
    """El sostén queda parejo desde el segundo a: si no, cada vuelta se escucharía como un latido."""
    e = np.sqrt(np.maximum(uniform_filter1d((x ** 2).mean(0), int(v * SR)), 0)) + 1e-6; z = x.shape[1] - SR // 4; ref = np.median(e[a:max(a + SR // 2, z)]); s = np.clip((np.arange(x.shape[1]) - a * .4) / (a * .6), 0, 1); return x * np.clip(ref / e, .2, tope) ** s
def bucle(x, A):
    """Busca dónde cerrar la vuelta: el final más parecido al principio, onda contra onda. Devuelve el audio y [desde, hasta]."""
    m = x.mean(0); W = int(.12 * SR); a = int(A * SR); fin = x.shape[1] - int(.05 * SR); F = min(int(.35 * SR), a - 100); mej = (-2, fin)
    r = m[a - W:a]; lo = max(a + int(1.2 * SR), fin - int(1.4 * SR)) - W; T = m[lo:fin]
    if len(T) > W: n = 2 ** int(np.ceil(np.log2(len(T) + W))); c = np.fft.irfft(np.fft.rfft(T, n) * np.conj(np.fft.rfft(r, n)), n)[:len(T) - W]; q = np.cumsum(np.r_[0, T ** 2]); c = c / np.sqrt((q[W:len(T)] - q[:len(T) - W]) * (r ** 2).sum() + 1e-12); k = int(np.argmax(c)); mej = (float(c[k]), lo + k + W)
    ro, z = mej; t = np.linspace(0, 1, F); p, s = 1 - t, t; ro_ = float(np.corrcoef(m[z - F:z], m[a - F:a])[0, 1]); nor = 1 / np.sqrt(p * p + s * s + 2 * max(0., ro_) * p * s); y = x[:, :z].copy(); y[:, z - F:] = (x[:, z - F:z] * p + x[:, a - F:a] * s) * nor; return y, [round(a / SR, 6), round(z / SR, 6)], ro
def uno(d):
    n, fam, tags, car, pat, seg, paso, forma, lic = d; Z = {}
    for p in sorted((FU / car).iterdir()):
        m = re.search(pat, p.name)
        if m: k = int(m[1]) if m[1].isdigit() else 12 * int(m[2] or 1) + 12 + NOTA[m[1]]; Z.setdefault(k, []).append(p)
    el = []
    for k in sorted(Z):
        if n == 'Guitarra infinita' and k > 77: continue      # más arriba la cuerda se apaga enseguida: no hay qué sostener
        if not el or k - el[-1] >= paso: el.append(k)
    X = {k: [leer(p, seg) for p in Z[k][:2 if forma == 'ancha' else 1]] for k in el}; al = {k: altura(X[k][0], k) for k in el}; el = [k for k in el if al[k]]; oc = int(np.median([al[k][0] - k for k in el])); zonas, B, R, peor = [], [], [], 1
    for k in el:
        x = X[k]; dif = 0. if n == 'Violines temblando' or lic == 'fsbs' and abs(al[k][1]) > .3 else al[k][1]; nota = k + (int(al[k][0] - k) if n == 'Bajo eléctrico' else oc)
        if forma == 'suelta':
            y = x[0].mean(0, keepdims=True); f = min(int(min(1.5, seg * .3) * SR), y.shape[1] // 2); y[:, -f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2; y *= min(.12 / rms(y[:, :SR]), .85 / np.abs(y).max()); b = None
        else:
            A = 1.5 if n in ('Guitarra infinita', 'Muro de guitarras') else .9
            if n in ('Guitarra infinita', 'Muro de guitarras'):      # una toma al medio y otra abierta a los lados (en mono desaparece): sin el golpe de la púa
                q = min(z.shape[1] for z in x); y = np.stack([x[i % len(x)].mean(0)[:q] for i in (0, 1)]); y = y if len(x) > 1 else np.stack([y[0], np.roll(y[1], 500)]); y = y[:, int(.12 * SR):]; y = np.stack([emparejar(z[None], int(A * SR), .14, 60)[0] for z in y]); y[1] *= .5 * rms(y[0]) / rms(y[1]); y = np.stack([y[0] + y[1], y[0] - y[1]]); y[:, :int(.35 * SR)] *= np.sin(np.linspace(0, np.pi / 2, int(.35 * SR))) ** 2
            else: y = x[0] if forma == 'ancha' else x[0].mean(0, keepdims=True); y = emparejar(y[:, :int(np.max(np.nonzero(np.abs(y).max(0) > .06 * np.abs(y).max())[0], initial=0)) + 1], int(A * SR))
            if y.shape[1] < (A + 1.5) * SR: print('  corta', n, k, round(y.shape[1] / SR, 2)); continue
            y, b, ro = bucle(y, A); peor = min(peor, ro); y *= min(.13 / rms(y[:, int(A * SR):]), .9 / np.abs(y).max())
        y[:, :12] *= np.linspace(0, 1, 12); rng = np.random.default_rng(k); y = (y + (rng.random(y.shape) - rng.random(y.shape)) / 32768).clip(-1, 1); f = f's/i-{plano(n)}-{nota}.wav'; R.append((f, (y * 32767).round().astype(np.int16))); zonas.append([round(nota + dif, 2) if abs(dif) > .04 else nota, f]); B.append(b)
    o = sorted(range(len(zonas)), key=lambda i: zonas[i][0]); zonas, B = [zonas[i] for i in o], [B[i] for i in o]
    ins = dict(id='i-' + plano(n), n=n, c=fam, t=tags, zonas=zonas, lic=lic); ins.update(bucles=B) if forma != 'suelta' else 0; ins['p'] = dict(aR=dict(suelta=.3, sigue=.25, ancha=.8)[forma]); paq = {}; tira, pos, num = [], 0, 0
    def cerrar():
        nonlocal tira, pos, num
        if tira: sf.write(LIB / f'p/{ins["id"]}{num}-{R[0][1].shape[0]}.flac', np.concatenate([y for y in tira], 1).T, SR, format='FLAC', subtype='PCM_16', compression_level=1.0); tira, pos, num = [], 0, num + 1
    for f, y in R:
        if pos * 2 * y.shape[0] > 5_000_000: cerrar()
        paq[f] = [f'p/{ins["id"]}{num}-{y.shape[0]}.flac', pos, y.shape[1], y.shape[0]]; tira.append(y); pos += y.shape[1]
    cerrar(); return ins, paq, round(peor, 2)
if __name__ == '__main__':
    lib = json.loads((LIB / 'libreria.json').read_text()); viejos = {plano(d[0]) for d in L}
    for i in [i for i in lib['instrumentos'] if i['id'][2:] in viejos]:
        for z in i['zonas']:
            for f in z[1:]: lib['paq'].pop(f, None)
        lib['instrumentos'].remove(i)
    for i in lib['instrumentos']: i.setdefault('c', next(f for f, r in FAM.items() if re.fullmatch(r, i['n'])))
    with ProcessPoolExecutor(4) as ex:
        for ins, paq, peor in ex.map(uno, L): lib['instrumentos'].append(ins); lib['paq'].update(paq); lib['licencias'][ins['lic']] = CREDITO[ins['lic']]; print(ins['n'], [z[0] for z in ins['zonas']], 'peor vuelta', peor)
    usa = {q[0] for q in lib['paq'].values()}
    for f in (LIB / 'p').iterdir():
        if f'p/{f.name}' not in usa: f.unlink(); print('ya no se usa', f.name)
    (LIB / 'libreria.json').write_text(json.dumps(lib, ensure_ascii=False, separators=(',', ':'))); print(len(lib['instrumentos']), 'instrumentos,', round(sum(f.stat().st_size for f in (LIB / 'p').iterdir()) / 1e6), 'MB')
