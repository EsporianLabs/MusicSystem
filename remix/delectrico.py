"""Remix de Delectrico v2: indie dance / melodic techno a 124 BPM.

    python remix/delectrico.py "CANCION.mp3" "CARPETA" [tonos]

Arma cada sonido por separado y SIN mezclar (seco, sin reverb ni sidechain). La mezcla se hace en la
mesa (remix/mesa/index.html). "tonos" es una lista de semitonos, por ejemplo: 0,-3,-2,2"""
import subprocess, sys, os, json
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np, soundfile as sf
from pedalboard import Compressor, HighpassFilter, HighShelfFilter, PeakFilter, LowpassFilter, LowShelfFilter
sys.path.insert(0, str(Path(__file__).parent))
from motor import *

BPM_ORIG, FASE, BPM = 117.0, 0.244, 124.0     # medidos sobre el MP3: tempo y segundo del primer tiempo
B = 240 / BPM * SR; ST = B / 16
BARS = 184; N = int((BARS + 3) * B)
AFIN = 5                                      # la grabacion esta 5 cents arriba de La 440
AQUI = Path(__file__).parent
cancion, salida = Path(sys.argv[1]), Path(sys.argv[2]); salida.mkdir(parents=True, exist_ok=True)
TONOS = [int(x) for x in (sys.argv[3] if len(sys.argv) > 3 else '0').split(',')]
assert TONOS[0] == 0
TR = 0
nota = lambda m, c=0: hz(m + TR, AFIN + c)

# ---------- la cancion original, separada y a tempo ----------
def separar(modelo):
    d = salida / 'separado' / modelo
    if not list(d.glob('*/vocals.wav')):
        subprocess.run([sys.executable, '-m', 'demucs', '-n', 'hf://' + modelo, '-o', str(salida / 'separado'), str(cancion)],
                       check=True, env={**os.environ, 'HF_HUB_DISABLE_XET': '1'})
    return next(d.glob('*/vocals.wav')).parent

def cargar(ruta, tono=0):
    """Cambia tempo y tono con el programa rubberband (el que trae pedalboard se corre con el tiempo)."""
    listo = salida / f'estirado_{ruta.stem}_{BPM:g}_{tono}.wav'
    if not listo.exists():
        x, sr = sf.read(ruta, always_2d=True); assert sr == SR
        tmp = salida / f'tmp_{ruta.stem}_{tono}.wav'
        sf.write(tmp, x[int(FASE * SR) - 2205:], SR, subtype='FLOAT')   # 50 ms de margen antes del primer tiempo
        subprocess.run(['rubberband', '-q', '-3', '-F', '--tempo', f'{BPM_ORIG}:{BPM}', '--pitch', str(tono), str(tmp), str(listo)], check=True, stderr=subprocess.DEVNULL); tmp.unlink()
    return sf.read(listo, always_2d=True)[0].T
MARGEN = 2205 * BPM_ORIG / BPM

P = {}
def pista(k): return P.setdefault(k, np.zeros((2, N)))
def poner(k, x, bar, paso=0, g=1.0):
    x = np.atleast_2d(x); i = int(round(bar * B + paso * ST)); n = min(x.shape[1], N - i)
    if n > 0 and i >= 0: pista(k)[:, i:i + n] += x[:, :n] * g
def pegar(k, fuente, desde, compases, en, g=1.0, antes=0.0, fin=0.0, sale=1200):
    a = int(MARGEN + (desde - antes / 4) * B); n = int((compases + antes / 4 - fin / 4) * B)
    x = fuente[:, a:a + n].copy(); f = 400
    x[:, :f] *= np.linspace(0, 1, f); x[:, -sale:] *= np.linspace(1, 0, sale)
    poner(k, x, en - antes / 4, g=g)

# ---------- mapa del tema ----------
SECC = [('Entrada', 0), ('Groove', 16), ('Verso', 32), ('Estribillo', 48), ('Break', 56), ('Sube', 64), ('Quiebre', 68.5), ('Drop 1', 72), ('Drop 1 con voz', 88),
        ('Percusión', 104), ('Puente', 112), ('Sube', 128), ('Drop 2', 136), ('Drop 2 con voz', 144), ('Final', 160), ('Salida', 168)]
LUZ, ESTR, OSC = ['D', 'F', 'C', 'G'], ['D', 'F', 'G', 'D'], ['Dm', 'C', 'Bb', 'F']
arm = ['Dm'] * 32 + LUZ * 4 + ESTR * 2 + LUZ * 2 + ESTR * 2 + LUZ * 4 + ESTR * 2 + LUZ * 2 + ['Dm'] * 8 \
    + ['Bb', 'F', 'Dm', 'G'] * 2 + OSC * 4 + LUZ * 2 + ESTR * 4 + LUZ * 2 + ['Dm'] * 16
assert len(arm) == BARS, len(arm)
ACORDE = {'D': [50, 57, 62, 64, 69], 'Dm': [50, 57, 60, 65, 69], 'F': [53, 57, 60, 67, 69], 'C': [48, 55, 62, 64, 67],
          'G': [55, 59, 62, 67, 69], 'Bb': [46, 53, 62, 65, 69]}
BAJO = {'D': 38, 'Dm': 38, 'F': 41, 'C': 36, 'G': 43, 'Bb': 34}
KICK = [b for b in range(BARS) if b < 56 or 72 <= b < 112 or 136 <= b]
DROP = [b for b in KICK if 72 <= b < 104 or 136 <= b < 168]
CORTA = {15, 31, 47, 55, 87, 103, 111, 143, 159, 167}              # el ultimo golpe se saca para dar aire al cambio
golpes = [b * 4 + q for b in KICK for q in range(4) if not (b in CORTA and q == 3)]

# ---------- 1. ritmo (no depende del tono) ----------
def muestra(f):
    x, sr = sf.read(AQUI / 'muestras' / f'{f}.wav', always_2d=True); x = x.T
    x = np.stack([resample_poly(c, SR, sr) for c in x]) if sr != SR else x
    return x / np.abs(x).max()

def loop(f, bpm):
    t1, t2 = salida / f'{f}.wav', salida / f'{f}_{BPM:g}.wav'
    if not t2.exists():
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(AQUI / 'muestras' / f'{f}.mp3'), '-ar', str(SR), str(t1)], check=True)
        subprocess.run(['rubberband', '-q', '-3', '--tempo', f'{bpm}:{BPM}', str(t1), str(t2)], check=True, stderr=subprocess.DEVNULL)
    x = corte(sf.read(t2, always_2d=True)[0].T, 420, 'high', 6)[:, :int(4 * B)]    # sin bombo: solo lo de arriba
    x = cuadrar(x, ST)                                              # venian 25 ms tarde y con swing propio
    return x / np.abs(x).max()

def ritmo():
    k_, cl, ch, oh, sh, rm = bombo(), palmas(), platillo(.06, .018), platillo(.28, .09), shaker(), rim()
    ride, t1, t2, t3 = platillo(.5, .16, .8), tom(50), tom(45), tom(57, .08)
    T = {k: muestra(k) for k in ('tabla_ghe1', 'tabla_ghe4', 'tabla_na', 'tabla_na_s', 'tabla_tun1', 'tabla_ke1', 'tabla_te1', 'tabla_re', 'drum_cymbal_open',
                                 'drum_splash_hard', 'ambi_swoosh', 'ambi_dark_woosh', 'misc_cineboom', 'drum_cowbell', 'elec_wood')}
    for g in golpes: poner('kick', k_, 0, g * 4)
    sw = lambda s: s                                                # sin swing: todo cae justo con el kick
    hum = lambda: .82 + .36 * rng.random()                          # ningun golpe suena igual a otro
    # patrones de tabla de 2 compases: (paso, golpe, fuerza, paneo)
    TAB = [(0,'tabla_ghe1',.55,0),(3,'tabla_na',.8,.3),(6,'tabla_te1',.6,-.3),(7,'tabla_ke1',.5,-.3),(10,'tabla_na',.7,.3),(11,'tabla_ghe4',.6,0),(14,'tabla_na_s',.8,.3),
           (16,'tabla_ghe1',.4,0),(18,'tabla_te1',.5,-.3),(19,'tabla_na',.8,.3),(22,'tabla_tun1',.45,.1),(25,'tabla_ke1',.5,-.3),(26,'tabla_na',.7,.3),(27,'tabla_re',.5,-.3),(29,'tabla_te1',.6,-.3),(30,'tabla_ghe4',.7,0),(31,'tabla_na',.6,.3)]
    pan = lambda x, p: np.stack([x[0] * (1 - max(p, 0)), x[-1] * (1 + min(p, 0))])
    for b in KICK:
        d = b in DROP; perc = 104 <= b < 112
        if 16 <= b < 176:
            for q in (1, 3): poner('palmas', cl, b, q * 4, .95)
            if b % 4 == 3: poner('palmas', cl, b, 15, .35)
        if b >= 8:
            for q in range(4): poner('platillos', oh, b, q * 4 + 2, 1 if d else .75)
        for s in range(16): poner('platillos', ch, b, sw(s), (.42, .2, .0, .34)[s % 4] * hum())
        if d and b not in range(72, 80):
            for q in range(8): poner('platillos', ride, b, q * 2, .42 if q % 2 == 0 else .25)
        for s in range(16): poner('percus', sh, b, sw(s), (.13, .1, .3, .16)[s % 4] * hum())
        for s, k, g, p in TAB:
            if s // 16 == b % 2 and (b >= 16 or s % 4 == 3): poner('percus', pan(T[k], p), b, sw(s % 16), g * hum() * (1.3 if perc else 1))
        for s, x, g in ((3, t1, .4), (6, t3, .28), (11, t2, .42), (14, t1, .3)): poner('percus', x, b, s, g * hum())
        for s in (5, 10, 13): poner('percus', rm, b, sw(s), .16 * hum())
        if d or perc:
            for s in (2, 5, 8, 11, 14): poner('percus', pan(T['drum_cowbell'], -.5), b, sw(s), .16 * hum())
        if b in CORTA or b % 8 == 7:                                # relleno al final de cada frase
            for j, s in enumerate((10, 12, 13, 14, 15)): poner('percus', (t3, t3, t1, t1, t2)[j], b, s, .55 + .08 * j)
    LA, LB = loop('123bpm_hse_drm_id_002_1170', 123), loop('125bpm_hse_drm_id_002_0808', 125)
    for b in range(24, 172, 4):
        if b in range(56, 72) or b in range(112, 136): continue
        poner('loop', LB if b in DROP else LA, b)
    # transiciones: algo avisa siempre antes de que entre un sonido
    def subida(b, largo, g):
        n = int(largo * B); r = np.linspace(0, 1, n)
        x = filtro(rng.standard_normal((2, n)), 250 * 2 ** (5.2 * r), 2.2, pasos=1)
        poner('efectos', filtro(x, 150 * 2 ** (4.5 * r), .8, 'high', 1) * r ** 2.2 * g, b - largo)
        f = 220 * 2 ** (2 * r ** 1.5); tono = np.sin(2 * np.pi * np.cumsum(f) / SR) * r ** 3 * .22 * g
        if largo >= 8: poner('efectos', tono, b - largo)
    def reves(b, k, g):                                             # platillo al reves: aspira hacia el golpe
        x = T[k][:, ::-1] * np.linspace(0, 1, T[k].shape[1]) ** 1.5; poner('efectos', x * g, b - x.shape[1] / B)
    def impacto(b, g):
        n = int(3 * B); t = np.arange(n) / SR
        x = filtro(rng.standard_normal((2, n)), 200 + 9000 * np.exp(-t / .5), .7) * np.exp(-t / .9) * .6
        x += np.sin(2 * np.pi * np.cumsum(36 + 60 * np.exp(-t / .09)) / SR) * np.exp(-t / .55) * .8
        poner('efectos', x * env(n, .002, 9, 1, .3), b, g=g)
        poner('efectos', T['drum_splash_hard'], b, g=g * .5)
    def bajada(b, g):                                               # ruido que cae despues del golpe
        n = int(4 * B); r = np.linspace(0, 1, n)
        poner('efectos', filtro(rng.standard_normal((2, n)), 9000 * 2 ** (-5 * r), 1.8, pasos=1) * (1 - r) ** 2 * g, b)
    for b, l, g in ((8, 4, .2), (16, 8, .3), (24, 4, .25), (32, 8, .35), (48, 4, .4), (56, 2, .3), (88, 4, .5), (104, 4, .4), (112, 4, .4), (144, 4, .5), (160, 4, .6), (168, 4, .3)): subida(b, l, g)
    for b in set(range(8, BARS, 8)) - {72, 136}: reves(b, 'drum_cymbal_open' if b % 16 == 0 else 'drum_splash_hard', .5 if b % 16 == 0 else .3)
    for b, g in ((16, .3), (32, .5), (56, .8), (72, 1.1), (88, .7), (104, .6), (112, .8), (136, 1.2), (144, .7), (160, .9), (168, .6)): impacto(b, g); bajada(b, g * .3)
    for b in (12, 28, 44, 60, 84, 100, 120, 156): poner('efectos', T['ambi_dark_woosh'], b, 8, .5)
    for b in (56, 112): poner('efectos', T['misc_cineboom'], b, 0, .7)
    # lo que pasa justo antes de cada drop (golpes, redoble, subida, guitarra) lo arma la mesa con piezas sueltas: ver quiebre.py

# ---------- 2. lo que tiene tono ----------
def golpe_bajo(m, acento):
    """Rolling bass: sierra con filtro que se cierra rapido (el 'taca-taca') y un seno abajo que da peso."""
    n = int(.98 * ST); f = nota(m); t = np.arange(n) / SR
    x = .7 * saw(f, n) + .45 * saw(f * 1.007, n, .3) + .3 * saw(f * 2, n, .6)
    x = filtro(np.tanh(1.5 * x), 110 + 1500 * acento * np.exp(-t / .038), 2.2)[0]
    return np.tanh(2.0 * (.8 * x + .75 * np.sin(2 * np.pi * f * t))) * env(n, .002, .12, .55, .012) * (.65 + .35 * acento)

ARP = [69, 74, 69, 76, 67, 69, 74, 67, 69, 76, 67, 74, 69, 67, 74, 72]     # notas del riff de la guitarra
MEL = [(0,0,8,69),(0,8,8,74),(1,0,12,72),(1,12,4,74),(2,0,8,76),(2,8,4,74),(2,12,4,72),(3,0,12,74),(3,12,4,71),
       (4,0,8,69),(4,8,8,74),(5,0,12,77),(5,12,4,76),(6,0,8,76),(6,8,4,74),(6,12,4,72),(7,0,16,74)]
COMPUERTA = [1, .12, .75, 1, .12, .95, .5, .12, 1, .12, .7, .95, .15, 1, .6, .85]    # ritmo de la guitarra distorsionada

def tonal(tono):
    global TR; TR = tono
    d6, dft = separar('htdemucs_6s'), separar('htdemucs_ft')
    with ThreadPoolExecutor(2) as ex: voz, gtr = ex.map(lambda r: cargar(r, tono), (dft / 'vocals.wav', d6 / 'guitar.wav'))
    # bajo
    c = {}
    for b in KICK:
        if b < 16 or b >= 178: continue
        voz_enc = arm[b] if b in range(32, 56) or b in range(88, 96) or b in range(144, 160) else 'Dm'
        r = BAJO[voz_enc]                                           # con voz sigue los acordes; sin voz, Re fijo: mas hipnotico
        for s in range(16):
            if s % 4 == 0 and not b in DROP: continue
            ac = {0: .25, 1: .55, 2: 1, 3: .75}[s % 4]; m = r
            if s in (7, 14): m += 12
            if b % 4 == 3 and voz_enc == 'Dm' and s >= 12: m = (38, 36, 41, 36)[s - 12]
            if b < 32 and s in (1, 5, 9): continue                  # al principio respira mas
            if (m, ac) not in c: c[m, ac] = golpe_bajo(m, ac)
            poner('bajo', c[m, ac], b, s, .9 + .2 * (s % 4 == 2))
    # colchon de fondo
    for b in range(24, 176):
        n = int(1.35 * B); x = sum(supersaw(nota(m), n, 5, 13) for m in ACORDE[arm[b]])
        poner('colchon', x * env(n, .25, 9, 1, .6), b)
    # arpegio metalico: mitad FM (metal), mitad sierra corta
    ca = {}
    for b in range(24, 176):
        for s in range(16):
            m = ARP[(s + 5 * (b % 2)) % 16] + (12 if b in DROP and s % 8 == 3 else 0)
            if m not in ca:
                n = int(3 * ST); t = np.arange(n) / SR
                met = np.stack([fm(nota(m, -4), n, 3.51, 3.2, .06), fm(nota(m, 4), n, 3.49, 3.2, .06)])
                ca[m] = filtro(.55 * met + .6 * supersaw(nota(m), n, 3, 9, .6), 700 + 6500 * np.exp(-t / .045), 1.3) * env(n, .001, .1, 0, .05)
            poner('arpegio', ca[m], b, s, (.9, .55, .75, .6)[s % 4])
    # sinte de fondo, metalico
    def melodia(en, g=1.0):
        for cc, s, l, m in MEL:
            n = int((l + .8) * ST); t = np.arange(n) / SR
            x = .6 * supersaw(nota(m), n, 5, 11, .9) + .55 * np.stack([fm(nota(m, -5), n, 2.0, 2.2, .5), fm(nota(m, 5), n, 3.51, 1.6, .3)])
            poner('sinte', x * env(n, .02, .5, .7, .12), en + cc, s, g)
    for e in (72, 80, 96, 136, 160): melodia(e)
    # piano, apenas, en los breaks
    for b in list(range(56, 72)) + list(range(112, 128)):
        A = ACORDE[arm[b]]
        for s, m, g in ((0, A[0], .8), (0, A[2] + 12, .7), (6, A[4], .5), (10, A[3] + 12, .55), (14, A[1] + 12, .4)):
            n = int(14 * ST); t = np.arange(n) / SR; f = nota(m)
            x = sum(np.sin(2 * np.pi * f * h * (1 + .0004 * h * h) ** .5 * t) * np.exp(-t * (1.1 + .75 * h)) / h ** 1.5 for h in range(1, 9))
            poner('piano', np.stack([x, np.roll(x, 12)]) * env(n, .004, 9, 1, .15), b, s, g)
    # guitarra original
    for b in range(8, 32, 4): pegar('guitarra', gtr, 4, 4, b)
    pegar('guitarra', gtr, 12, 16, 32); pegar('guitarra', gtr, 20, 8, 48)
    pegar('guitarra', gtr, 4, 4, 56); pegar('guitarra', gtr, 8, 3, 60); pegar('guitarra', gtr, 7, 1, 63)
    pegar('guitarra', gtr, 39, 5.5, 64); pegar('guitarra', gtr, 4, 2, 70, fin=1)
    for b in (72, 76, 80, 84, 96, 100, 136, 140, 160, 164, 168, 172): pegar('guitarra', gtr, 4, 4, b)
    pegar('guitarra', gtr, 59, 8, 88); pegar('guitarra', gtr, 59, 16, 144)
    P['guitarra'] = fx(P['guitarra'], HighpassFilter(150), Compressor(-22, 2.5, 12, 140), PeakFilter(2600, 1.5, .8))
    # la misma guitarra con distorsion, cortada en semicorcheas: el motor de los drops
    x = np.zeros((2, N))
    for b in DROP:
        i, j = int(b * B), int((b + 1) * B); x[:, i:j] = P['guitarra'][:, i:j]
    x = distorsion(x / np.abs(x).max(), 14)
    g = np.zeros(N)
    for b in DROP:
        for s in range(16): g[int(round(b * B + s * ST)):int(round(b * B + (s + 1) * ST))] = COMPUERTA[s]
    g = oaconvolve(g, np.hanning(353) / np.hanning(353).sum(), mode='same')
    y = x * g; y[1] = .55 * y[1] + .7 * np.roll(y[0], int(.013 * SR)); P['guitarra_dist'] = y
    voces(voz)

def voces(voz):
    # "antes" y "fin" son tiempos: cada frase entra desde su primera palabra y sale en el hueco que sigue a la ultima
    def cola(b):                                                    # la ultima nota se va rebotando en vez de terminar seca
        a, z = int((b - .4) * B), int(b * B); x = np.zeros((2, int(2.4 * B))); x[:, :z - a] = P['voz'][:, a:z] * np.hanning(z - a) ** .5
        P['voz'][:, a:a + x.shape[1]] += .5 * eco(x, 3 * ST / SR, .55, 6, 3200)
    pegar('voz', voz, 12, 16, 32, antes=.3, fin=-.3, sale=3000); pegar('voz', voz, 20, 8, 48, antes=1.3, fin=-.5, sale=4000)
    P['voz'][:, int(47.675 * B):int(48 * B)] *= .8                 # ahi se pisan la cola del verso y el arranque del estribillo
    pegar('voz', voz, 30, 8, 56, antes=.3, fin=2.32, sale=11000); pegar('voz', voz, 39, 5.6, 64, antes=1.3, sale=3000)   # "va a venir" entero
    pegar('voz', voz, 59, 8, 88, antes=1.1, fin=1.2, sale=24000); cola(95.7)
    pegar('voz', voz, 51, 8, 112, antes=.6, fin=1.05, sale=10000); pegar('voz', voz, 74, 8, 120, antes=.55, fin=-.88, sale=3000)
    pegar('voz', voz, 80.17, 2.05, 128.17, sale=3000); pegar('voz', voz, 80.17, 2.05, 130.17, sale=3000); pegar('voz', voz, 80.17, 1.67, 132.17, sale=3000)
    for b in (134, 134.25, 134.5, 134.75): pegar('voz', voz, 80.25, .25, b)
    for i in range(6): pegar('voz', voz, 80.25, .125, 135 + i * .125, g=.9, sale=2500 if i == 5 else 900)
    pegar('voz', voz, 59, 16, 144, antes=1.1, fin=-1.4, sale=20000); cola(160.35)
    v = P['voz']; e = np.sqrt(oaconvolve((v ** 2).sum(0), np.ones(2205) / 2205, mode='same').clip(0)); r = e.max()
    v *= np.clip((20 * np.log10(e / r + 1e-9) + 42) / 10, 0, 1)     # puerta: calla los restos de la separacion entre frases
    P['voz'] = fx(v, HighpassFilter(120), HighpassFilter(120), PeakFilter(300, -3.5, 1), Compressor(-26, 3.5, 3, 80), Compressor(-18, 2.5, 15, 200),
                  PeakFilter(3200, 3.5, .8), HighShelfFilter(9000, 3))
    for b in list(range(74, 88, 4)) + list(range(98, 104, 4)) + [105, 109, 138, 142, 162, 166, 170]:
        pegar('cortes', voz, 80.25, .5, b + .25, sale=4000); pegar('cortes', voz, 81.5, .4, b + 1.5, sale=4000)
    P['cortes'] = fx(P['cortes'], HighpassFilter(350), Compressor(-24, 3, 4, 90), PeakFilter(2500, 2, .8), LowpassFilter(8000))

VOL = dict(kick=-15, bajo=-17.5, palmas=-20.5, platillos=-21.5, percus=-20.5, loop=-24, efectos=-23, guitarra=-19.5, guitarra_dist=-16.5,
           voz=-15, cortes=-22, arpegio=-23, sinte=-26, colchon=-25, piano=-28)
MONO = {'kick', 'bajo'}
PICAN = {'palmas', 'platillos', 'percus', 'loop'}

# ---------- 3. exportar en bloques de 4 compases para la mesa ----------
MG = int(.06 * SR)                                                  # 60 ms de margen a cada lado para fundir bloques
KB = dict(voz=192, guitarra=160, guitarra_dist=160, kick=96, bajo=96)
def exportar(grupo, tono, ids, info, conserva=False):
    tmp = salida / f'tmp_{grupo}'; tmp.mkdir(exist_ok=True); aud = salida / 'mesa' / info.get('carpeta', 'audio'); aud.mkdir(parents=True, exist_ok=True)
    def nivel(k):
        x = nivelar(P[k], VOL[k]); x = domar(x) if k in PICAN else x; pico = np.abs(x).max(); return k, x / pico * .89, 20 * np.log10(pico / .89)
    with ThreadPoolExecutor(4) as ex: L = list(ex.map(nivel, ids))
    if tono == 0:
        for k, x, g in L:
            m = np.abs(x).max(0); q = [m[int(i * ST):int((i + 1) * ST)].max() for i in range(BARS * 16)]
            info.setdefault('pistas', {})[k] = dict(picos=''.join(chr(48 + int(min(61, v / .89 * 61))) for v in q))
            if k == 'voz':
                e = np.array(q); info['vozenv'] = ''.join(str(int(min(9, 12 * v / e.max()))) for v in e)
            sf.write(salida / f'pista_{k}.flac', (x * 10 ** ((g - 6) / 20)).T.clip(-1, 1), SR, subtype='PCM_24')
    def bloque(a):
        k, x, g, b = a; i, j = int(round(b * B)) - MG, int(round((b + 4) * B)) + MG
        y = np.zeros((2, j - i)); s = max(i, 0); z = x[:, s:min(j, N)]; y[:, s - i:s - i + z.shape[1]] = z
        if np.abs(y).max() < 1e-4: return k, b, b''
        w = tmp / f'{k}_{tono}_{b}.wav'; sf.write(w, (y.mean(0) if k in MONO else y.T), SR, subtype='PCM_24')
        r = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(w), '-c:a', 'libmp3lame', '-b:a', f'{KB.get(k, 128)}k', '-map_metadata', '-1', '-id3v2_version', '0', '-f', 'mp3', '-'], capture_output=True, check=True).stdout
        w.unlink(); return k, b, r
    with ThreadPoolExecutor(4) as ex: R = list(ex.map(bloque, [(k, x, g, b) for k, x, g in L for b in range(0, BARS, 4)]))
    viejo = info.setdefault('bloques', {}).get(grupo, []); idx = info['bloques'][grupo] = []
    if conserva:                                                    # lo que no se rehizo se copia tal cual del archivo anterior
        for a in range(0, BARS, 16):
            d = (aud / f'{grupo}-{a // 16:02d}.mp3').read_bytes(); R += [(k, b, d[o:o + n]) for b in range(a, min(a + 16, BARS), 4) for k, (o, n) in viejo[b // 4].items() if k not in ids]
    for a in range(0, BARS, 16):                                    # un archivo cada 16 compases, con sus 4 bloques adentro
        buf = b''
        for b in range(a, min(a + 16, BARS), 4):
            e = {}
            for k, bb, r in R:
                if bb == b and r: e[k] = [len(buf), len(r)]; buf += r
            idx.append(e)
        (aud / f'{grupo}-{a // 16:02d}.mp3').write_bytes(buf)
    g0 = info.setdefault('gan', {}).setdefault(grupo, {}); g0.update({k: round(g, 2) for k, _, g in L})

f = salida / 'mesa' / 'pistas.json'
if sys.argv[4:] == ['ritmo']:                                       # rehace solo el ritmo y conserva lo demas
    info = json.loads(f.read_text()); info['gan']['ritmo'] = {}; ritmo(); exportar('ritmo', 0, list(P), info)
    f.write_text(json.dumps(info, separators=(',', ':'), ensure_ascii=False)); sys.exit()
if sys.argv[4:] == ['voz']:                                         # rehace solo la voz y los cortes, en todos los tonos
    info = json.loads(f.read_text()); d = separar('htdemucs_ft') / 'vocals.wav'
    for t in TONOS: voces(cargar(d, t)); exportar(f't{t}', t, list(P), info, conserva=True); P.clear(); print('voz', t, flush=True)
    f.write_text(json.dumps(info, separators=(',', ':'), ensure_ascii=False)); sys.exit()
info = dict(bpm=BPM, compases=BARS, margen=.06, secciones=SECC, golpes=golpes, tonos=TONOS)
ritmo(); RIT = list(P); exportar('ritmo', 0, RIT, info); P.clear()
for t in TONOS:
    rng = np.random.default_rng(11); import motor; motor.rng = rng
    tonal(t); exportar(f't{t}', t, list(P), info); P.clear(); print('tono', t, 'listo', flush=True)
info['orden'] = ['kick', 'bajo', 'palmas', 'platillos', 'percus', 'golpes', 'loop', 'guitarra', 'gtr_quiebre', 'guitarra_dist', 'voz', 'cortes', 'arpegio', 'sinte', 'colchon', 'piano', 'redoble', 'efectos']
for k in ('golpes', 'redoble', 'gtr_quiebre'): info['pistas'][k] = dict(picos='')      # las dispara la mesa
assert set(info['orden']) == set(info['pistas'])
(salida / 'mesa' / 'pistas.json').write_text(json.dumps(info, separators=(',', ':')))
