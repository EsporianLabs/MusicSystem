"""Remix de Delectrico: indie dance / melodic techno, 122 BPM, para sunset o sunrise.

    python remix/delectrico.py "CANCION.mp3" "CARPETA_SALIDA"

Separa la cancion (la primera vez), arma el remix y exporta WAV, MP3 y pistas sueltas."""
import subprocess, sys, os
from pathlib import Path
import numpy as np, soundfile as sf
from concurrent.futures import ThreadPoolExecutor
from pedalboard import Compressor, HighpassFilter, HighShelfFilter, PeakFilter, LowpassFilter, Chorus, Distortion
sys.path.insert(0, str(Path(__file__).parent))
from motor import *

BPM_ORIG, FASE, BPM = 117.0, 0.244, 122.0     # medidos sobre el MP3: tempo y segundo del primer tiempo
COMPAS = 240 / BPM; B = COMPAS * SR; ST = B / 16
BARS = 192; N = int((BARS + 3) * B)
AFIN = 5                                      # la grabacion esta 5 cents arriba de La 440

cancion, salida = Path(sys.argv[1]), Path(sys.argv[2]); salida.mkdir(parents=True, exist_ok=True)

# ---------- 1. separar y estirar la original ----------
def separar(modelo):
    d = salida / 'separado' / modelo
    if not list(d.glob('*/vocals.wav')):
        subprocess.run([sys.executable, '-m', 'demucs', '-n', 'hf://' + modelo, '-o', str(salida / 'separado'), str(cancion)],
                       check=True, env={**os.environ, 'HF_HUB_DISABLE_XET': '1'})
    return next(d.glob('*/vocals.wav')).parent

def cargar(ruta):
    """Cambia el tempo sin cambiar el tono. Usa el programa rubberband directo: la version que trae
    pedalboard se va corriendo mas de 1 ms por segundo y la cancion termina fuera de ritmo."""
    listo = salida / f'estirado_{ruta.stem}_{BPM:g}_{FASE}.wav'
    if not listo.exists():
        x, sr = sf.read(ruta, always_2d=True); assert sr == SR
        tmp = salida / f'tmp_{ruta.stem}.wav'
        sf.write(tmp, x[int(FASE * SR) - 2205:], SR, subtype='FLOAT')   # 50 ms de margen antes del primer tiempo
        subprocess.run(['rubberband', '-q', '-3', '--tempo', f'{BPM_ORIG}:{BPM}', str(tmp), str(listo)], check=True); tmp.unlink()
    return sf.read(listo, always_2d=True)[0].T

MARGEN = 2205 * BPM_ORIG / BPM
d_voz, d_gtr = separar('htdemucs_ft'), separar('htdemucs_6s')
with ThreadPoolExecutor(3) as ex: voz, bat, gtr = ex.map(cargar, (d_voz / 'vocals.wav', d_voz / 'drums.wav', d_gtr / 'guitar.wav'))

pistas = {}
def pista(k): return pistas.setdefault(k, np.zeros((2, N)))
def poner(k, x, bar, paso=0, g=1.0):
    x = np.atleast_2d(x); i = int(round(bar * B + paso * ST)); n = min(x.shape[1], N - i)
    if n > 0 and i >= 0: pista(k)[:, i:i + n] += x[:, :n] * g
def pegar(k, fuente, desde, compases, en, g=1.0, antes=0.0, fin=0.0):
    """Copia compases de la original. 'antes' suma tiempos previos (la voz arranca antes del uno)."""
    a = int(MARGEN + (desde - antes / 4) * B); n = int((compases + antes / 4 - fin / 4) * B)
    x = fuente[:, a:a + n].copy(); f = 400
    x[:, :f] *= np.linspace(0, 1, f); x[:, -f:] *= np.linspace(1, 0, f)
    poner(k, x, en - antes / 4, g=g)
def curva(*puntos):
    """Automatizacion: puntos (compas, valor) unidos con rectas."""
    b, v = zip(*puntos); return np.interp(np.arange(N) / B, b, v)
def expo(*p): return 2 ** curva(*[(b, np.log2(v)) for b, v in p])

# ---------- 2. armonia ----------
# LUZ es el riff original; ESTR, el estribillo original; OSC, la version oscura para las explosiones.
LUZ, ESTR, OSC = ['D', 'F', 'C', 'G'], ['D', 'F', 'G', 'D'], ['Dm', 'C', 'Bb', 'F']
ACORDE = {'D': [50, 57, 62, 64, 69], 'Dm': [50, 57, 60, 65, 69], 'F': [53, 57, 60, 64 + 3, 69],
          'C': [48, 55, 62, 64, 67], 'G': [55, 59, 62, 67, 69], 'Bb': [46, 53, 62, 65, 69]}
BAJO = {'D': 38, 'Dm': 38, 'F': 41, 'C': 36, 'G': 43, 'Bb': 34}
arm = ['Dm'] * 32 + LUZ * 4 + ESTR * 2 + LUZ * 4 + ESTR * 2 + OSC * 4 + LUZ * 4 + ['Dm'] * 8
arm += ['Bb', 'F', 'Dm', 'G'] * 2 + OSC * 4 + OSC * 2 + ESTR * 4 + LUZ * 2 + ['Dm'] * 16
assert len(arm) == BARS, len(arm)

# ---------- 3. bateria ----------
KICK = [b for b in range(BARS) if b < 56 or 80 <= b < 120 or 144 <= b]
DROP = [b for b in KICK if 80 <= b < 112 or 144 <= b < 176]
k_, cl, ch, oh, sh, rm, ride = bombo(), palmas(), platillo(.06, .018), platillo(.28, .085), shaker(), rim(), platillo(.5, .16, .8)
t1, t2, t3 = tom(50), tom(45), tom(57, .08)
for b in KICK:
    corte_fin = b in (31, 47, 55, 95, 111, 151, 167)               # silencio corto antes de cada cambio
    for q in range(4):
        if not (corte_fin and q == 3): poner('bombo', k_, b, q * 4)
    if b >= 8 and b < 184:
        for q in (1, 3): poner('palmas', cl, b, q * 4, .9 + .1 * (q == 3))
    if b >= 4:
        for q in range(4): poner('platillos', oh, b, q * 4 + 2, .8 if b in DROP else .55)
    if b >= 12 and b < 188:
        for s in range(16): poner('platillos', ch, b, s + (.16 if s % 2 else 0), (.5, .22, .0, .3)[s % 4] * (.8 + .4 * rng.random()))
        for s in range(16): poner('percu', sh, b, s + (.16 if s % 2 else 0), (.18, .1, .3, .14)[s % 4])
    if b in DROP and (b >= 96):
        for q in range(4): poner('platillos', ride, b, q * 4, .45); poner('platillos', ride, b, q * 4 + 2, .25)
    for s, x, g in ((3, t1, .5), (6, t3, .3), (11, t2, .5), (14, t1, .35)): poner('percu', x, b, s, g * (1 if b >= 16 else .7))
    for s in (5, 10, 13): poner('percu', rm, b, s + .1, .13)
    if corte_fin or b % 16 == 15:
        for j, s in enumerate((12, 13, 14, 15)): poner('percu', (t3, t1, t1, t2)[j], b, s, .7)
for ini, fin in ((72, 80), (136, 144)):                            # redoble que se acelera
    for b in range(ini, fin):
        r = (b - ini) / (fin - ini); paso = 4 if r < .5 else 2 if r < .75 else 1
        for s in np.arange(0, 16 if b < fin - 1 else 12, paso): poner('redoble', cl, b, s, .15 + .6 * r + .02 * s / 16)

# ---------- 4. bajo ----------
def nota_bajo(m, pasos, brillo, acento=1.0):
    n = int(pasos * ST); f = hz(m, AFIN); t = np.arange(n) / SR
    x = .6 * saw(f, n) + .4 * saw(f * 1.006, n, .3) + .35 * np.sign(np.sin(2 * np.pi * f * t))
    x = filtro(x, 90 + brillo * acento * np.exp(-t / .07), 1.6)[0]
    return np.tanh(1.6 * (x * .7 + .9 * np.sin(2 * np.pi * f * t))) * env(n, .003, .25, .6, .02)
cb = {}
def bajo(m, p, br, b, s, g=1.0):
    if (m, p, br) not in cb: cb[m, p, br] = nota_bajo(m, p, br)
    poner('bajo', cb[m, p, br], b, s, g)
for b in KICK:
    r = BAJO[arm[b]]
    if 8 <= b < 16 and b % 2 == 0:
        for s, l in ((6, 2), (10, 1), (11, 3)): bajo(r, l, 500, b, s, .7)
    elif b in DROP:                                                # drop: semicorcheas que galopan entre bombos
        for s, d, g in ((2, 0, 1), (3, 0, .75), (6, 0, 1), (7, 12, .7), (10, 0, 1), (11, 0, .75), (14, 12, .9), (15, 0, .8)):
            bajo(r + d, 1, 1500 if b < 144 else 2100, b, s, g)
    elif 16 <= b < 184:                                            # groove indie dance, con aire
        for s, d, l, g in ((2, 0, 1, 1), (3, 0, 1, .8), (6, 0, 2, 1), (10, 0, 1, .9), (11, 12, 1, .7), (13, 0, 1, .8), (14, 0 if b % 4 < 3 else -2, 2, 1)):
            bajo(r + d, l, 850, b, s, g)

# ---------- 5. sintetizadores ----------
def acorde_en(k, b, largo, n_ac, atq, sol, voces=5, des=13, oct_=0):
    n = int((largo + .35) * B); x = sum(supersaw(hz(m + oct_, AFIN), n, voces, des) for m in ACORDE[n_ac])
    poner(k, x * env(n, atq, 9, 1, sol), b)
for b in range(32, 176):
    acorde_en('colchon', b, 1, arm[b], .25, .6)
for b in DROP:                                                     # golpes de acorde del drop
    n = int(2.2 * ST); x = sum(supersaw(hz(m + 12, AFIN), n, 5, 16) for m in ACORDE[arm[b]][1:])
    x = filtro(x * env(n, .003, .16, .25, .05), 600 + 5200 * np.exp(-np.arange(n) / SR / .09), .9)
    for s, g in ((0, .8), (3, 1), (6, .9), (10, 1), (13, .7)): poner('golpes', x, b, s, g)

# el arpegio hereda las notas del riff (Sol La Re Mi): encaja sobre todos los acordes
ARP = [69, 74, 69, 76, 67, 69, 74, 67, 69, 76, 67, 74, 69, 67, 74, 72]
ca = {}
for b in range(24, 180):
    for s in range(16):
        m = ARP[(s + 5 * (b % 2)) % 16] + (12 if (b in DROP and s % 8 == 3) else 0)
        if m not in ca:
            n = int(3 * ST); t = np.arange(n) / SR
            ca[m] = filtro(supersaw(hz(m, AFIN), n, 3, 9, .6) * env(n, .002, .11, .0, .05), 500 + 4500 * np.exp(-t / .05), 1.2)
        poner('arpegio', ca[m], b, s, (.9, .55, .7, .6)[s % 4])

# melodia principal, una frase de 8 compases: (compas, paso, largo, nota)
MEL_OSC = [(0,0,6,69),(0,6,2,67),(0,8,4,69),(0,12,2,72),(0,14,2,74),(1,0,6,74),(1,6,2,72),(1,8,8,67),
           (2,0,6,65),(2,6,2,67),(2,8,4,69),(2,12,4,74),(3,0,8,72),(3,8,4,69),(3,12,4,67),
           (4,0,6,69),(4,6,2,67),(4,8,4,69),(4,12,2,72),(4,14,2,74),(5,0,6,76),(5,6,2,74),(5,8,8,72),
           (6,0,6,74),(6,6,2,76),(6,8,8,77),(7,0,6,76),(7,6,2,74),(7,8,4,72),(7,12,4,74)]
MEL_LUZ = [(0,0,8,69),(0,8,8,74),(1,0,12,72),(1,12,4,74),(2,0,8,76),(2,8,4,74),(2,12,4,72),(3,0,12,74),(3,12,4,71),
           (4,0,8,69),(4,8,8,74),(5,0,12,77),(5,12,4,76),(6,0,8,76),(6,8,4,74),(6,12,4,72),(7,0,16,74)]
def melodia(k, frase, en, oct_=0, g=1.0, hasta=8):
    for c, s, l, m in frase:
        if c >= hasta: continue
        n = int((l + .8) * ST); t = np.arange(n) / SR
        v = 1 + .0022 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - .25) / .3, 0, 1)    # vibrato que entra tarde
        x = supersaw(hz(m + oct_, AFIN), n, 5, 11, .8)
        x += .5 * np.sin(2 * np.pi * np.cumsum(hz(m + oct_, AFIN) * v) / SR)
        poner(k, x * env(n, .012, .5, .7, .09), en + c, s, g)
for e in (80, 88): melodia('melodia', MEL_OSC, e)
for e in (96, 104): melodia('melodia', MEL_LUZ, e, g=.8)
for e in (144,): melodia('melodia', MEL_OSC, e); melodia('melodia', MEL_OSC, e, 12, .45)
melodia('melodia', MEL_LUZ, 168); melodia('melodia', MEL_LUZ, 168, 12, .5)
melodia('melodia', MEL_OSC, 128, g=.3)                             # anticipo lejano en el puente

# piano suave de los breaks
def piano(m, l):
    n = int(l * ST); t = np.arange(n) / SR; f = hz(m, AFIN)
    x = sum(np.sin(2 * np.pi * f * h * (1 + .0004 * h * h) ** .5 * t) * np.exp(-t * (1.1 + .75 * h)) / h ** 1.5 for h in range(1, 9))
    return np.stack([x, np.roll(x, 12)]) * env(n, .004, 9, 1, .15)
for b in list(range(64, 80)) + list(range(120, 136)):
    A = ACORDE[arm[b]]
    for s, m, g in ((0, A[0], .8), (0, A[2] + 12, .7), (6, A[4], .5), (10, A[3] + 12, .55), (14, A[1] + 12, .4)): poner('piano', piano(m, 14), b, s, g)

# ---------- 6. la original: guitarra y voz ----------
for b in range(16, 32, 4): pegar('guitarra', gtr, 4, 4, b)         # riff limpio, entra filtrado
pegar('guitarra', gtr, 4, 24, 32)
for b in (56, 60, 64, 68): pegar('guitarra', gtr, 4 if b % 8 == 0 else 8, 4 if b % 8 == 0 else 3, b)
for b in (60, 68): pegar('guitarra', gtr, 7, 1, b + 3)
pegar('guitarra', gtr, 39, 8, 72, fin=1)
for b in (96, 100, 104, 108): pegar('guitarra', gtr, 4, 4, b)
pegar('guitarra', gtr, 59, 16, 152)
for b in (168, 172, 176, 180): pegar('guitarra', gtr, 4, 4, b)

pegar('voz', voz, 4, 24, 32, antes=0)                              # verso, verso y estribillo
pegar('voz', voz, 30, 8, 64)                                       # break: voz con guitarra y piano
pegar('voz', voz, 39, 8, 72, antes=1, fin=1)
pegar('voz', voz, 51, 8, 120, antes=.5)                            # puente
pegar('voz', voz, 74, 8, 128)
for i, b in enumerate((136, 138, 140)): pegar('voz', voz, 80, 2, b, g=1)
pegar('voz', voz, 59, 16, 152, antes=1)
for b in (142, 142.25, 142.5, 142.75): pegar('voz', voz, 80.25, .25, b, g=.9)   # se corta y repite antes de explotar
for i in range(6): pegar('voz', voz, 80.25, .125, 143 + i * .125, g=.85)
for b in list(range(82, 96, 4)) + list(range(98, 112, 4)) + [114, 118, 146, 150, 170, 174]:       # ecos de la voz en los drops
    pegar('cortes', voz, 80.25, .5, b + .25); pegar('cortes', voz, 81.5, .5, b + 1.5)

pegar('banda', bat, 59, 16, 152); pegar('banda', bat, 59, 8, 168)   # la bateria real, de fondo

# ---------- 7. efectos de transicion ----------
def subida(b, largo, g=1.0):
    n = int(largo * B); r = np.linspace(0, 1, n)
    x = filtro(rng.standard_normal((2, n)), 250 * 2 ** (5.2 * r), 2.5, pasos=1); x = filtro(x, 150 * 2 ** (4.5 * r), .8, 'high', 1)
    poner('fx', x * r ** 2 * g, b - largo)
def impacto(b, g=1.0):
    n = int(3 * B); t = np.arange(n) / SR
    x = filtro(rng.standard_normal((2, n)), 200 + 9000 * np.exp(-t / .5), .7) * np.exp(-t / .9) * .7
    x += np.sin(2 * np.pi * np.cumsum(38 + 50 * np.exp(-t / .09)) / SR) * np.exp(-t / .5) * .8
    poner('fx', x * env(n, .002, 9, 1, .3), b, g=g)
for b, l, g in ((16, 4, .35), (32, 4, .4), (48, 4, .4), (80, 8, 1), (96, 4, .5), (144, 8, 1.1), (152, 2, .4), (168, 4, .5)): subida(b, l, g)
for b, g in ((16, .35), (32, .5), (56, .8), (80, 1), (96, .7), (112, .6), (144, 1.1), (152, .6), (168, .9), (176, .6)): impacto(b, g)

# ---------- 8. automatizacion, efectos y mezcla ----------
P = pistas
P['guitarra'] = fx(P['guitarra'], HighpassFilter(150), Compressor(-22, 2.2, 15, 150), PeakFilter(2800, 1.5, .8))
P['guitarra'] = filtro(P['guitarra'], expo((16, 350), (31, 2600), (32, 5000), (48, 14000), (56, 3500), (64, 9000), (72, 2500), (79, 15000), (96, 16000), (176, 14000), (184, 300)), .9)
P['voz'] = fx(P['voz'], HighpassFilter(110), HighpassFilter(110), Compressor(-24, 3, 4, 90), PeakFilter(320, -2, 1), PeakFilter(3500, 1.5, .9), HighShelfFilter(9000, 1.5))
P['banda'] = fx(P['banda'], HighpassFilter(1800), HighpassFilter(1800), Compressor(-26, 3, 5, 80))
P['cortes'] = fx(P['cortes'], HighpassFilter(400), LowpassFilter(5000))
P['colchon'] = filtro(P['colchon'], expo((32, 500), (48, 1100), (56, 500), (72, 1300), (79.8, 9000), (80, 3400), (111.9, 3500), (112, 900), (120, 600), (136, 1500), (143.8, 10000), (144, 4200), (176, 1500)), .8)
P['colchon'] = corte(P['colchon'], 170, 'high', 2)
P['arpegio'] = filtro(P['arpegio'], expo((24, 400), (48, 1600), (56, 700), (72, 900), (79.8, 9000), (80, 6000), (111.9, 8000), (112, 1800), (120, 500), (136, 1500), (143.8, 11000), (144, 7000), (176, 5000), (180, 500)), 1.1)
P['melodia'] = corte(filtro(P['melodia'], expo((80, 3500), (95, 7500), (112, 7500), (128, 900), (136, 1200), (144, 7000), (176, 10000)), 1.0), 220, 'high', 2)
P['golpes'] = corte(P['golpes'], 260, 'high', 2)
P['bajo'] = fx(filtro(P['bajo'], expo((0, 250), (16, 500), (32, 1400), (80, 2600), (144, 3600), (176, 1200), (184, 300)), .8), Compressor(-18, 3, 8, 80))

VOL = dict(bombo=-15.5, bajo=-17.5, palmas=-21.5, platillos=-23, percu=-25.5, redoble=-26, colchon=-23, golpes=-20.5, arpegio=-24,
           melodia=-17.5, piano=-24, guitarra=-19.5, voz=-16, cortes=-23, fx=-23, banda=-25)
with ThreadPoolExecutor(4) as ex: P.update(zip(P, ex.map(lambda k: nivelar(P[k], VOL[k]), P)))
P['colchon'] *= 10 ** (curva((32, -4), (56, 0), (72, 1), (80, -1), (112, -1), (120, 2), (143, 3), (144, 0), (176, 0)) / 20)
P['guitarra'] *= 10 ** (curva((16, 0), (55.9, -2), (56, 1), (79, 1), (96, 0), (176, 0)) / 20)
P['voz'] *= 10 ** (curva((32, 0), (64, 1), (120, 0), (152, -.5)) / 20)

# contraste: los breaks bajan para que el drop explote; el arranque guarda aire
aire = 10 ** (curva((0, -2.5), (32, -2.5), (55.95, -2), (56, -10), (64, -8.5), (72, -8), (79.7, -4.5), (80, 0), (111.95, 0), (112, -2.5),
                    (119.95, -2.5), (120, -9.5), (136, -8), (143.7, -4), (144, .5), (175.95, .5), (176, -2), (192, -3)) / 20)
for k in P: P[k] *= aire

# espacio: salas y ecos por separado, para poder agacharlos con el bombo
sala = P['palmas'] * .35 + P['percu'] * .3 + P['guitarra'] * .22 + P['voz'] * .16
grande = P['voz'] * curva((32, .12), (56, .3), (80, .1), (119, .3), (143.9, .55), (144, .1)) + P['melodia'] * .3 + P['colchon'] * .3 + P['arpegio'] * .3 \
    + P['piano'] * .5 + P['cortes'] * .8 + P['redoble'] * .3 + P['guitarra'] * curva((32, .05), (55.9, .05), (56, .3), (79, .3), (80, .08))
P['espacio'] = reverb(sala, 1.1) + reverb(corte(grande, 250, 'high', 2), 4.2, pre=.035)
P['ecos'] = eco(P['voz'] * curva((32, .16), (56, .3), (80, .12), (120, .32), (144, .1)) + P['melodia'] * .28 + P['arpegio'] * .4 + P['cortes'] * .6, 3 * ST / SR)

# el bombo "agacha" al resto: ese bombeo es lo que hace bailar
def bombeo(prof):
    e = np.ones(N); n = int(4 * ST); t = np.arange(n) / n
    f = 1 - prof * (1 - np.clip(t / .72, 0, 1) ** 1.6)
    for b in KICK:
        for q in range(4):
            if q == 3 and b in (31, 47, 55, 95, 111, 151, 167): continue
            i = int(round(b * B + q * 4 * ST)); e[i:i + n] = np.minimum(e[i:i + n], f[:max(0, min(n, N - i))])
    return oaconvolve(e, np.hanning(265) / np.hanning(265).sum(), mode='same')
for k, p in dict(bajo=.9, colchon=.75, golpes=.55, arpegio=.55, melodia=.4, guitarra=.4, voz=.12, cortes=.4, banda=.3, espacio=.6, ecos=.55, piano=.3, fx=.3).items(): P[k] *= bombeo(p)
hueco = np.ones(N)                                                  # medio segundo de vacio antes de cada explosion
for b in (80, 144): hueco[int((b - .25) * B):int(b * B)] = 0
hueco = oaconvolve(hueco, np.hanning(881) / np.hanning(881).sum(), mode='same')
for k in P:
    if k not in ('voz', 'ecos', 'espacio'): P[k] *= hueco

# ---------- 9. master y exportacion ----------
mezcla = sum(P.values()); final = master(mezcla, -9)
fade = np.ones(N); i = int(BARS * B); fade[i:] = np.linspace(1, 0, N - i) ** 2; final *= fade
base = str(salida / 'Delectrico (Remix)')
sf.write(base + '.wav', final.T, SR, subtype='PCM_24')
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', base + '.wav', '-b:a', '320k', '-metadata', 'title=Deléctrico (Remix)', '-metadata', 'artist=Babasónicos', '-metadata', 'TBPM=122', '-metadata', 'TKEY=Dm', base + '.mp3'], check=True)
(salida / 'pistas').mkdir(exist_ok=True); esc = .5 / max(np.abs(x).max() for x in P.values())
with ThreadPoolExecutor(4) as ex: list(ex.map(lambda kx: sf.write(salida / 'pistas' / f'{kx[0]}.flac', (kx[1] * esc).T, SR, subtype='PCM_24'), P.items()))
print('LUFS', round(lufs(final), 2), 'duracion', round(N / SR), 's')
