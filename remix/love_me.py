"""Remix de Love Me (JMSN) a 125 BPM, con el mismo motor y la misma mesa que Delectrico.

    python remix/separar_voz.py "CANCION.mp3" "CARPETA"
    python remix/love_me.py "CARPETA"                    (deja la mesa lista en CARPETA/mesa)

El original va a 80,5 BPM. La voz se lleva a 83,33 (+3,5 %, sin cambiar el tono) y cada pulso suyo dura
un pulso y medio del club: 125 / 1,5 = 83,33. Solo se corta donde el cantante calla."""
import sys, json, shutil, subprocess
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np, soundfile as sf
from pedalboard import Compressor, HighpassFilter, PeakFilter
AQUI = Path(__file__).parent; sys.path.insert(0, str(AQUI))
import motor
from motor import *

BPM, ORIG = 125.0, 80.5
B = 240 / BPM * SR; ST = B / 16; BARS = 236; N = int((BARS + 3) * B)
nota = lambda m, c=0: hz(m, -8 + c)                                 # la grabacion esta 8 cents abajo de La 440
salida = Path(sys.argv[1]); T_ = lambda n: np.arange(n) / SR
P = {}
def pista(k): return P.setdefault(k, np.zeros((2, N)))
def poner(k, x, bar, paso=0, g=1.0):
    x = np.atleast_2d(x); i = int(round(bar * B + paso * ST)); n = min(x.shape[1], N - i)
    if n > 0 and i >= 0: pista(k)[:, i:i + n] += x[:, :n] * g

# ---------- mapa: sigue el orden de la cancion original ----------
SECC = [('Entrada', 0), ('Voz sola', 32), ('Gancho', 38), ('Groove', 56), ('Verso', 62), ('Sube', 78), ('Drop 1', 90), ('Silencio', 112.5), ('Verso 2', 114), ('Break', 122),
        ('Crece', 136), ('Silencio', 146.5), ('Drop 2 con voz', 148), ('A capela', 172), ('Drop final', 178), ('Salida', 202)]
RITMO = [(0, 32), (38, 112.5), (114, 122), (148, 172), (178, 234)]
en = lambda b, L: any(a <= b < z for a, z in L)
DROP = [(90, 112.5), (148, 172), (178, 202)]
AIRE = [31.75, 55.75, 61.5, 77.5, 89.5, 121.75, 201.5]              # el bombo falta justo antes de cada cambio
golpes = [q for q in range(BARS * 4) if en(q / 4, RITMO) and not any(a <= q / 4 < np.ceil(a + .01) for a in AIRE)]
CON_VUELTA = [(32, 56), (90, 114), (122, 130), (148, 202)]          # donde suena la progresion del estribillo; el resto va sobre Si bemol
def raiz(b):
    """Solb (6 tiempos), Fa (12) y la subida Sib-Do-Reb-Mib (1,5 cada una): la armonia original a tiempo de club."""
    for a, z in CON_VUELTA:
        if a <= b < z:
            if a == 122: return (30, 29, 29)[int((b - 122) // 2)] if b < 128 else (34, 36, 37, 39)[min(3, int((b - 128) * 4 / 1.5 + 1e-6))]
            p = ((b - a) * 4) % 24 + 1e-6; return 30 if p < 6 else 29 if p < 18 else (34, 36, 37, 39)[int((p - 18) / 1.5)]
    return 34
ACORDE = {30: [54, 58, 61, 65], 29: [53, 58, 60, 63], 34: [53, 58, 61, 65], 36: [55, 58, 60, 63], 37: [53, 56, 61, 65], 39: [55, 58, 61, 63]}
def tramos(a, z, tope=4):
    x = a
    while x < z - 1e-6:
        y = x
        while y < z - 1e-6 and raiz(y) == raiz(x) and y - x < tope: y += .125
        yield x, min(y, z) - x, raiz(x); x = y

# ---------- ritmo ----------
def muestra(f):
    x, sr = sf.read(AQUI / 'muestras' / f'{f}.wav', always_2d=True); x = x.T
    x = np.stack([resample_poly(c, SR, sr) for c in x]) if sr != SR else x; return x / np.abs(x).max()
def loop(f, bpm):
    t = salida / f'{f}_{BPM:g}.wav'; fil = [] if bpm == BPM else ['-af', f'rubberband=tempo={BPM / bpm}:channels=together']
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(AQUI / 'muestras' / f'{f}.mp3'), *fil, '-ar', str(SR), str(t)], check=True)
    x = corte(sf.read(t, always_2d=True)[0].T, 420, 'high', 6)[:, :int(4 * B)]; x = cuadrar(x, ST); return x / np.abs(x).max()
pan = lambda x, p: (lambda x: np.stack([x[0] * (1 - max(p, 0)), x[-1] * (1 + min(p, 0))]))(np.atleast_2d(x))
hum = lambda a=.1: 1 - a + 2 * a * motor.rng.random()
def kick(f0, barrido, tb, cuerpo, forma, click, empuje, largo=.46):
    n = int(largo * SR); t = T_(n); x = np.sin(2 * np.pi * np.cumsum(f0 + barrido * np.exp(-t / tb) + 380 * np.exp(-t / .0045)) / SR) * np.exp(-(t / cuerpo) ** forma)
    x += corte(motor.rng.standard_normal(n), [1500, 9000], 'band', 2) * np.exp(-t / .004) * click; return np.tanh(empuje * x) / np.tanh(empuje) * env(n, .0004, 9, 1, .06)
def pasos():
    for b in range(BARS):
        for s in range(16):
            x = b + s / 16
            if en(x, RITMO) and not any(a <= x < np.ceil(a + .01) for a in AIRE): yield b, s, en(x, DROP)

def r_kick(son): return lambda: [poner('kick', son, 0, g * 4) for g in golpes]
def kick_retumbe():
    r_kick(kick(49, 130, .026, .2, 2, .5, 2.6))(); n = int(.98 * ST); t = T_(n)
    r = corte(np.tanh(3 * np.sin(2 * np.pi * 46 * t)) + .5 * motor.rng.standard_normal(n), 95, 'low') * env(n, .012, .06, .5, .02)
    for g in golpes:
        for s, v in ((1, .3), (2, .44), (3, .36)): poner('kick', r, 0, g * 4 + s, v)
def r_palmas():
    c = palmas()
    for b, s, d in pasos():
        if 16 <= b < 228 and (s in (4, 12) or (s == 15 and b % 4 == 3)): poner('palmas', c, b, s, .35 if s == 15 else .95)
def r_platillos():
    ch, oh, ride = platillo(.06, .018), platillo(.28, .09), platillo(.5, .16, .8)
    for b, s, d in pasos():
        poner('platillos', ch, b, s, (.42, .2, 0, .34)[s % 4] * hum())
        if s % 4 == 2 and 8 <= b < 226: poner('platillos', oh, b, s, 1 if d else .75)
        if d and b >= 148 and s % 2 == 0: poner('platillos', ride, b, s, .42 if s % 4 == 0 else .25)
def r_percus():
    """Toms graves y rim. El rim marca cada 6 semicorcheas: es el pulso de la voz, y une los dos tempos."""
    a, b_, c, r, sh = tom(46, .1), tom(41, .09), tom(53, .05), rim(), shaker(); n = int(.05 * SR); tic = corte(motor.rng.standard_normal((2, n)), 8500, 'high', 2) * np.exp(-T_(n) / .008)
    ini = [z for _, z in SECC]
    for b, s, d in pasos():
        x = b + s / 16; i0 = max(z for z in ini if z <= x); k = int(round((x - i0) * 16))
        poner('percus', tic, b, s, (0, .16, .3, .2)[s % 4] * hum())
        if b < 8: continue
        for q, y, g, p in ((3, a, .5, 0), (6, b_, .42, -.25), (11, a, .5, 0), (14, c, .3, .3)):
            if s == q and b >= 16: poner('percus', pan(y, p), b, s, g * hum())
        if k % 6 == 0: poner('percus', pan(r, .35), b, s, .3 * hum())
        if d and s % 4 == 2: poner('percus', sh, b, s, .34)
        if b % 8 == 5 and s >= 12 and b >= 16: poner('percus', (a, b_, a, c)[s - 12], b, s, .34 + .08 * (s - 12))
def percus_indie():
    cb = muestra('drum_cowbell'); n = int(.11 * SR); t = T_(n); bo = [tom(m, .06) for m in (58, 65)]
    pand = corte(sum(np.sin(2 * np.pi * f * t + f) for f in (6100, 7350, 8900, 10300)) * .2 + motor.rng.standard_normal((2, n)) * .5, 5500, 'high', 2) * np.exp(-t / .014)
    for b, s, d in pasos():
        poner('percus', pand, b, s, (.24, .12, .4, .16)[s % 4] * hum(.16))
        if b >= 16 and s in (0, 3, 6, 10, 12): poner('percus', pan(cb, -.35), b, s, .26 * hum())
        if b >= 16 and s in (2, 5, 7, 11, 13, 14): poner('percus', pan(bo[s in (5, 11, 14)], .4), b, s, .3 * hum())
def r_loop():
    LA, LB = loop('123bpm_hse_drm_id_002_1170', 123), loop('125bpm_hse_drm_id_002_0808', 125)
    for a, z, x in ((24, 32, LA), (44, 61.5, LA), (70, 77.5, LA), (78, 89.5, LA), (90, 112.5, LB), (114, 121.75, LA), (148, 172, LB), (178, 201.5, LB), (202, 218, LA)):
        b = a
        while b < z: n = int(min(4, z - b) * B); y = x[:, :n].copy(); y[:, -200:] *= np.linspace(1, 0, min(200, y.shape[1])); poner('loop', y, b); b += 4
def r_transiciones():
    T = {k: muestra(k) for k in ('drum_cymbal_open', 'drum_splash_hard', 'ambi_dark_woosh', 'misc_cineboom')}; R = motor.rng; cl = palmas()
    for ini, fin in ((84, 89.5), (138, 146.5)):                     # redoble que se acelera
        s = 0
        while ini + s / 16 < fin - 1e-6: r = s / 16 / (fin - ini); poner('redoble', cl, ini, s, .12 + .7 * r ** 1.3); s += 4 if r < .5 else 2 if r < .75 else 1
    def subida(b, largo, g):
        n = int(largo * B); r = np.linspace(0, 1, n); x = filtro(R.standard_normal((2, n)), 250 * 2 ** (5.2 * r), 2.2, pasos=1)
        poner('efectos', filtro(x, 150 * 2 ** (4.5 * r), .8, 'high', 1) * r ** 2.2 * g, b - largo)
    def reves(b, k, g): x = T[k][:, ::-1] * np.linspace(0, 1, T[k].shape[1]) ** 1.5; poner('efectos', x * g, b - x.shape[1] / B)
    def impacto(b, g):
        n = int(3 * B); t = T_(n); x = filtro(R.standard_normal((2, n)), 200 + 9000 * np.exp(-t / .5), .7) * np.exp(-t / .9) * .6 + np.sin(2 * np.pi * np.cumsum(36 + 60 * np.exp(-t / .09)) / SR) * np.exp(-t / .55) * .8
        poner('efectos', x * env(n, .002, 9, 1, .3), b, g=g); poner('efectos', T['drum_splash_hard'], b, g=g * .5)
    for b, l, g in ((16, 8, .3), (32, 6, .3), (38, 2, .35), (56, 4, .35), (62, 4, .3), (78, 4, .35), (90, 8, .9), (114, 1.5, .35), (146.5, 8, .9), (178, 6, 1.1), (202, 4, .4)): subida(b, l, g)
    for b in (16, 38, 56, 62, 78, 90, 114, 122, 160, 190, 202, 218): reves(b, 'drum_cymbal_open', .45)
    for b, g in ((38, .5), (56, .5), (90, 1), (122, .7), (148, 1.2), (160, .6), (178, 1.3), (190, .7), (202, .7)): impacto(b, g)
    for b in (12, 28, 60, 126, 132, 210): poner('efectos', T['ambi_dark_woosh'], b, 8, .5)
    for b in (32, 122, 172): poner('efectos', T['misc_cineboom'], b, 0, .6)
    boom = kick(38, 110, .045, .7, 1.2, .5, 2.8, 1.6)
    def golpe(f0): n = int(.9 * SR); t = T_(n); return np.tanh(2.6 * np.sin(2 * np.pi * np.cumsum(f0 + 1.7 * f0 * np.exp(-t / .03)) / SR) * np.exp(-(t / .24) ** 1.3)) * env(n, .0008, 9, 1, .1) + .5 * corte(R.standard_normal((2, n)), [500, 6000], 'band', 2) * np.exp(-t / .035)
    for i in range(7): poner('golpes', golpe((78, 78, 74, 74, 69, 69, 58)[i]) * (.5 + .08 * i), 177, i * 2)      # los siete golpes que anuncian el drop final
    for b in (90, 148, 178): poner('golpes', boom, b, 0, 1.1)

# ---------- tonal ----------
OCUPA = [(16, 31.75), (38, 112.5), (114, 121.75), (136, 146.5), (148, 172), (178, 226)]
def linea(son, patron):
    c = {}
    for b in range(BARS):
        for s in range(16):
            x = b + s / 16; q = patron(b, s)
            if not q or not en(x, OCUPA) or any(a <= x < np.ceil(a + .01) for a in AIRE): continue
            d, l, a = q; m = raiz(x) + d
            if (m, l, a) not in c: c[m, l, a] = son(nota(m), int(l * ST * .98), a)
            poner('bajo', c[m, l, a], b, s)
def b_taca(f, n, a):
    t = T_(n); x = filtro(np.tanh(1.5 * (.7 * saw(f, n) + .45 * saw(f * 1.007, n, .3) + .3 * saw(f * 2, n, .6))), 110 + 1500 * a * np.exp(-t / .038), 2.2)[0]
    return np.tanh(2 * (.8 * x + .75 * np.sin(2 * np.pi * f * t))) * env(n, .002, .12, .55, .012) * (.65 + .35 * a)
def b_redondo(f, n, a): t = T_(n); return np.tanh(1.6 * (np.sin(2 * np.pi * f * t) + .28 * np.sin(4 * np.pi * f * t) + .12 * np.sin(6 * np.pi * f * t) * np.exp(-t / .04))) * env(n, .004, .2, .7, .02) * a
def b_reese(f, n, a):
    t = T_(n); x = sum(saw(f * 2 ** (c / 1200), n, motor.rng.random()) for c in (-16, -5, 6, 17)) / 3
    return np.tanh(1.7 * (filtro(x, 380 + 500 * np.sin(np.pi * np.minimum(t * SR / n, 1)), 1.4)[0] + .7 * np.sin(2 * np.pi * f * t))) * env(n, .008, 9, 1, .03) * a
def b_acido(f, n, a): t = T_(n); x = filtro(np.tanh(1.1 * saw(f, n)), 160 + 2600 * a ** 2 * np.exp(-t / .07), 9)[0]; return np.tanh(2.2 * x + .7 * np.sin(2 * np.pi * f * t)) * env(n, .002, .15, .6, .015)
RODAR = lambda b, s: None if s % 4 == 0 else (12 if s in (7, 14) else 0, 1, (0, .55, 1, .75)[s % 4])
CONTRA = lambda b, s: {2: (0, 2, 1), 6: (0, 2, .95), 10: (0, 2, 1), 14: (0, 2, .95)}.get(s)
ACIDO = lambda b, s: {1: (0, 1, .6), 2: (0, 1, 1), 3: (12, 1, .7), 5: (0, 1, .5), 6: (0, 1, .9), 9: (0, 1, .6), 10: (12, 1, 1), 13: (0, 1, .8), 14: (0, 1, 1), 15: (12, 1, .6)}.get(s)

def arpegio(son, solo3=False):
    """Semicorcheas con acento cada 3: ese acento es la corchea de la voz."""
    c = {}
    for a, z in ((24, 31.75), (38, 112.5), (114, 122), (130, 146.5), (148, 230)):
        for i in range(int((z - a) * 16)):
            if solo3 and i % 3: continue
            x = a + i / 16; m = ACORDE[raiz(x)][(i // 3 + i % 3) % 4] + 12 + (12 if i % 24 == 21 else 0)
            if m not in c: c[m] = son(nota(m))
            poner('arpegio', c[m], x, 0, 1 if i % 3 == 0 else .38)
def a_calido(f): n = int(3 * ST); return filtro(supersaw(f, n, 5, 12, .8), 400 + 3800 * np.exp(-T_(n) / .06), 1.1) * env(n, .002, .14, 0, .05)
def a_metal(f): n = int(3 * ST); return filtro(.55 * np.stack([fm(f, n, 3.51, 3.2, .06), fm(f, n, 3.49, 3.2, .06)]) + .6 * supersaw(f, n, 3, 9, .6), 700 + 6500 * np.exp(-T_(n) / .045), 1.3) * env(n, .001, .1, 0, .05)
def a_campana(f): n = int(6 * ST); return np.stack([fm(f * 2 ** (d / 1200), n, 1.41, 2.4, .18) for d in (-5, 5)]) * env(n, .001, .2, 0, .1)

MEL = [(0, 3, 77), (3, 3, 75), (6, 6, 72), (12, 3, 75), (15, 3, 77), (18, 1.5, 77), (19.5, 1.5, 75), (21, 1.5, 80), (22.5, 1.5, 82)]      # (tiempo, largo, nota): baja, sostiene y al final sube
def melodia(son):
    for L in (178, 184, 190, 196):
        for o, d, m in MEL:
            n = int((d + .5) * 4 * ST); poner('lead', son(nota(m), n), L + o / 4)
            if L >= 190: poner('lead', son(nota(m - 12), n), L + o / 4, 0, .6)
def l_ancho(f, n): t = T_(n); return np.tanh(1.3 * filtro(supersaw(f, n, 7, 13) + .5 * supersaw(f / 2, n, 3, 8), 1100 + 4200 * np.exp(-t / .5), 1.1)) * env(n, .012, .8, .75, .22)
def l_analogico(f, n): t = T_(n); v = f * (1 + .004 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(t / .5, 1)); p = np.cumsum(v) / SR; x = sum(np.sin(2 * np.pi * h * p) / h for h in range(1, 13)); return filtro(np.stack([x, np.roll(x, 240)]), 900 + 2600 * np.exp(-t / .3), 1.8) * env(n, .015, .6, .8, .2)
def l_coro(f, n): x = supersaw(f, n, 7, 18); return sum(corte(x, [c * .88, c * 1.12], 'band', 1) * g for c, g in ((650, 1), (1080, .8), (2650, .5), (3400, .25))) * env(n, .09, 9, 1, .22)

def colchon(son):
    for a, z in ((16, 112.5), (122, 234)):
        for x, d, r in tramos(a, z):
            n = int((d + .4) * B); poner('colchon', sum(son(nota(m), n) for m in ACORDE[r]) * env(n, .22, 9, 1, .4 * B / SR), x)
def cuerdas(f, n):
    t = T_(n); R = motor.rng; v = np.cumsum(f * (1 + .003 * np.sin(2 * np.pi * (5 + R.random()) * t + R.random() * 6))) / SR
    x = sum(np.sin(2 * np.pi * h * v + R.random() * 6) / h ** 1.25 for h in range(1, 9)); return x * np.array([[.5 + .5 * R.random()], [.5 + .5 * R.random()]])
def acordes_drop():
    """Pared de sierras: abre recien en los drops."""
    for a, z in ((90, 112.5), (148, 172), (178, 202)):
        for x, d, r in tramos(a, z):
            n = int((d + .15) * B); ns = ACORDE[r] + ([ACORDE[r][1] + 12] if a > 100 else []); y = sum(supersaw(nota(m), n, 7, 16) for m in ns); poner('muro', y * env(n, .01, 9, 1, .15 * B / SR), x)
def coro_():
    for a, z in ((56, 62), (78, 90), (130, 146.5), (160, 172), (178, 202)):
        for x, d, r in tramos(a, z):
            n = int((d + .4) * B); y = sum(supersaw(nota(m), n, 7, 20) for m in ACORDE[r][1:]); poner('coro', sum(corte(y, [c * .85, c * 1.15], 'band', 1) * g for c, g in ((700, 1), (1150, .7), (2800, .35))) * env(n, .4, 9, 1, .4 * B / SR), x)
def piano_():
    for a, z in ((32, 38), (122, 136), (172, 178)):
        for x, d, r in tramos(a, z, 2):
            for j, m in enumerate([r + 12] + ACORDE[r]):
                n = int(14 * ST); t = T_(n); f = nota(m); y = sum(np.sin(2 * np.pi * f * h * (1 + .0004 * h * h) ** .5 * t) * np.exp(-t * (1.1 + .75 * h)) / h ** 1.5 for h in range(1, 9))
                poner('piano', np.stack([y, np.roll(y, 12)]) * env(n, .004, 9, 1, .15), x, j * 3 if d >= 1 else j * .12, .8 - .08 * j)

# ---------- voz ----------
REL = BPM / 1.5 / ORIG; PULSO = 60 / ORIG
def estirar(k):
    f = salida / f'{k}_{BPM:g}.wav'
    if not f.exists(): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(salida / f'{k}.wav'), '-af', f'rubberband=tempo={REL}:pitch=1:formant=preserved:pitchq=quality:channels=together', '-ar', str(SR), '-c:a', 'pcm_f32le', str(f)], check=True)
    return sf.read(f, always_2d=True)[0].T
# (segundo de corte inicial, final, compas original, compas del remix, fundido de salida). Los cortes caen en silencios medidos
CORTES = [(0, 50.5, 0, 32, .08), (60.3, 72.35, 20, 62, .08), (72.35, 84.12, 24, 70, .08), (84.12, 157.15, 28, 78, .08), (157.15, 165.95, 52, 114, .08),
          (.3, 3.4, 0, 122, .08), (3.4, 6.35, 1, 124, .08), (6.35, 9.3, 2, 126, .08), (9.3, 12.7, 3, 128, .45), (165.95, 265.5, 56, 130, .5)]
def cantar(k, v):
    for a, z, o, c, sale in CORTES:
        x = v[:, int(a / REL * SR):int(z / REL * SR)].copy(); f, s = int(.03 * SR), int(sale * SR); x[:, :f] *= np.linspace(0, 1, f); x[:, -s:] *= np.linspace(1, 0, s)
        poner(k, x, c - ((1 + 4 * o) * PULSO - a) / REL * SR / B)

# ---------- exportar en el formato de la mesa ----------
VOL = dict(kick=-15, bajo=-17.5, palmas=-20.5, platillos=-21.5, percus=-21.5, golpes=-15, loop=-24, redoble=-25, efectos=-23, voz=-15, banda=-22, arpegio=-23, lead=-18.5, muro=-20.5, colchon=-24, coro=-24, piano=-24)
MONO, PICAN = {'kick', 'bajo'}, {'palmas', 'platillos', 'percus', 'loop'}
KB = dict(voz=192, muro=160, lead=160, kick=96, bajo=96); MG = int(.06 * SR)
def nivel(k):
    x = nivelar(P.pop(k), VOL[k]); assert np.isfinite(x).all(), k; x = domar(x) if k in PICAN else x; pico = np.abs(x).max(); x = x / pico * .89
    m = np.abs(x).max(0); q = np.array([m[int(i * ST):int((i + 1) * ST)].max() for i in range(BARS * 16)])
    return x, round(float(20 * np.log10(pico / .89)), 2), q
def bloques(k, x):
    def uno(b):
        i, j = int(round(b * B)) - MG, int(round((b + 4) * B)) + MG; y = np.zeros((2, j - i)); s = max(i, 0); z = x[:, s:min(j, N)]; y[:, s - i:s - i + z.shape[1]] = z
        if np.abs(y).max() < 1e-4: return b''
        w = (y.mean(0) if k in MONO else y.T).astype('<f4').tobytes()
        return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1' if k in MONO else '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{KB.get(k, 128)}k', '-map_metadata', '-1', '-id3v2_version', '0', '-f', 'mp3', '-'], input=w, capture_output=True, check=True).stdout
    with ThreadPoolExecutor(4) as ex: return list(ex.map(uno, range(0, BARS, 4)))
dib = lambda q: ''.join(chr(48 + int(min(61, v / .89 * 61))) for v in q)

def main():
    mesa = salida / 'mesa'; aud = mesa / 'audio'; shutil.rmtree(mesa, ignore_errors=True); aud.mkdir(parents=True)
    info = dict(bpm=BPM, compases=BARS, margen=.06, secciones=SECC, golpes=golpes, tonos=[0], pistas={}, bloques={}, gan={}, variantes={})
    voz = estirar('voz'); banda = estirar('base')
    def voces(): cantar('voz', voz); P['voz'] = fx(P['voz'], HighpassFilter(90), Compressor(-20, 1.8, 12, 160), PeakFilter(3200, 1, .8))    # apenas: la voz no se toca
    def banda_(): cantar('banda', banda); P['banda'] = fx(P['banda'], HighpassFilter(180))
    GRUPOS = dict(ritmo=[r_kick(bombo()), r_palmas, r_platillos, r_percus, r_loop, r_transiciones],
                  t0=[lambda: linea(b_taca, RODAR), voces, banda_, lambda: arpegio(a_calido), lambda: melodia(l_ancho), lambda: colchon(lambda f, n: supersaw(f, n, 5, 13)), acordes_drop, coro_, piano_])
    for g, L in GRUPOS.items():
        for f in L: f()
        ids = list(P); idx = [{} for _ in range(0, BARS, 4)]; bufs = {}; info['gan'][g] = {}
        for k in ids:
            x, gan, q = nivel(k); info['gan'][g][k] = gan; info['pistas'][k] = dict(picos=dib(q))
            if k == 'voz': info['vozenv'] = ''.join(str(int(min(9, 12 * v / q.max()))) for v in q)
            for i, r in enumerate(bloques(k, x)):
                if r: b = bufs.setdefault(i // 4, bytearray()); idx[i][k] = [len(b), len(r)]; b += r
            print(g, k, gan, flush=True)
        for a, b in bufs.items(): (aud / f'{g}-{a:02d}.mp3').write_bytes(bytes(b))
        info['bloques'][g] = idx
    VAR = dict(kick=[('retumbe', 'Con retumbe', kick_retumbe), ('profundo', 'Profundo', r_kick(kick(45, 95, .04, .33, 2.4, .18, 1.5, .48)))], percus=[('indie', 'Indie', percus_indie)],
               bajo=[('redondo', 'Redondo', lambda: linea(b_redondo, RODAR)), ('reese', 'Reese a contratiempo', lambda: linea(b_reese, CONTRA)), ('acido', 'Ácido', lambda: linea(b_acido, ACIDO))],
               arpegio=[('metal', 'Metálico', lambda: arpegio(a_metal)), ('campana', 'Campanas (solo el pulso de la voz)', lambda: arpegio(a_campana, True))],
               lead=[('analogico', 'Analógico', lambda: melodia(l_analogico)), ('coro', 'Coro', lambda: melodia(l_coro))], colchon=[('cuerdas', 'Cuerdas', lambda: colchon(cuerdas))])
    for k, L in VAR.items():
        for v, n, f in L:
            f(); x, gan, q = nivel(k); buf, idx = bytearray(), []
            for r in bloques(k, x): idx.append([len(buf), len(r)] if r else 0); buf += r
            (aud / f'x-{k}-{v}.mp3').write_bytes(bytes(buf)); info['variantes'].setdefault(k, {})[v] = dict(n=n, gan=gan, idx=idx, picos=dib(q)); print('alternativa', k, v, flush=True)
    info['orden'] = ['kick', 'bajo', 'palmas', 'platillos', 'percus', 'loop', 'voz', 'banda', 'muro', 'lead', 'arpegio', 'colchon', 'coro', 'piano', 'golpes', 'redoble', 'efectos']; assert set(info['orden']) == set(info['pistas'])
    (mesa / 'pistas.json').write_text(json.dumps(info, separators=(',', ':'), ensure_ascii=False)); armar_mesa(mesa)

def armar_mesa(mesa):
    """Usa la mesa de Delectrico tal cual y le cambia solo lo propio de este tema."""
    O = AQUI / 'mesa'; shutil.copy(O / 'motor.js', mesa); shutil.copy(AQUI / 'mesa_love_me.js', mesa / 'mezcla.js')
    def cambiar(f, pares):
        t = (O / f).read_text()
        for a, b in pares: assert a in t, f'{f}: no encuentro {a!r}'; t = t.replace(a, b)
        (mesa / f).write_text(t)
    cambiar('mesa.js', [("'mesa-delectrico-1'", "'mesa-love-me-1'"), ("0: 'Re menor (original)'", "0: 'Si bemol menor (original)'"), ('Mesa Deléctrico', 'Mesa Love Me'), ('Delectrico remix', 'Love Me remix')])
    cambiar('index.html', [('Mesa Deléctrico', 'Mesa Love Me'), ('124 es el tempo', '125 es el tempo'), ('voz, guitarra, bajo y sintes', 'voz, bajo y sintes')])
if __name__ == '__main__': armar_mesa(salida / 'mesa') if sys.argv[2:] == ['mesa'] else main()
