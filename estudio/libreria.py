"""Arma la librería de sonidos del estudio: sonidos sintetizados acá + grabaciones de dominio público.

    python estudio/libreria.py CARPETA_VCSL CARPETA_WAIVOPS SALIDA [CARPETA_VSCO]

CARPETA_VCSL:    git clone https://github.com/sgossner/VCSL           (dominio público, CC0)
CARPETA_WAIVOPS: git clone https://github.com/patchbanks/WaivOps-EDM-HSE  (CC BY 4.0: hay que nombrarlos)
CARPETA_VSCO:    git clone https://github.com/sgossner/VSCO-2-CE      (dominio público, CC0): los chelos
Deja SALIDA/libreria.json y los audios en SALIDA/s/."""
import sys, json, re, subprocess
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import numpy as np, soundfile as sf
AQUI = Path(__file__).parent; sys.path.insert(0, str(AQUI.parent / 'remix'))
import motor
from motor import SR, corte, filtro, env, supersaw, saw, fm, hz, reverb, eco, distorsion
VCSL, WAIV, SAL = map(Path, sys.argv[1:4]); (SAL / 's').mkdir(parents=True, exist_ok=True)
VSCO = Path(sys.argv[4]) if len(sys.argv) > 4 else None
rng = motor.rng = np.random.default_rng(11)
T = lambda s: np.arange(int(s * SR)) / SR
ruido = lambda s, c=2: rng.standard_normal((c, int(s * SR)))
banda = lambda x, a, b, o=2: corte(x, [a, b], 'band', o)
SON, INS = [], []

def guardar(cat, nombre, x, tags='', pico=.89, lic='', **k):
    """Recorta el silencio del principio y del final, nivela el pico y guarda en 16 bits con ruido de disimulo."""
    x = np.atleast_2d(np.asarray(x, float)); m = np.abs(x).max(0); M = m.max()
    if k.pop('recorta', 1): i = max(0, int(np.argmax(m > .02 * M)) - 20); x, m = x[:, i:], m[i:]
    j = len(m) - int(np.argmax(m[::-1] > .0008 * M)); x = x[:, :max(j, 400)].copy(); f = min(400, x.shape[1] // 4); x[:, -f:] *= np.linspace(1, 0, f); x[:, :8] *= np.linspace(0, 1, 8)
    if x.shape[0] == 2 and np.abs(x[0] - x[1]).max() < 1e-4 * M: x = x[:1]
    x = x / M * pico; x += (rng.random(x.shape) - rng.random(x.shape)) / 32768
    base = re.sub(r'[^a-z0-9]+', '-', (cat + '-' + nombre).lower().translate(str.maketrans('áéíóúñ', 'aeioun'))).strip('-'); a = f's/{base}.wav'
    sf.write(SAL / a, x.T.clip(-1, 1), SR, subtype='PCM_16')
    SON.append(dict(id=base, n=nombre, c=cat, f=a, d=round(x.shape[1] / SR, 3), t=tags, **({'l': lic} if lic else {}), **k)); return x

# ---------- bombos ----------
def kick(f0=48, gota=170, tg=.03, click=380, tc=.005, cuerpo=.28, forma=2.2, emp=2.6, tic=.5, tic_hz=(1800, 9000), toc=.3, largo=.5, sucio=0):
    t = T(largo); n = len(t); f = f0 + gota * np.exp(-t / tg) + click * np.exp(-t / tc)
    b = np.sin(2 * np.pi * np.cumsum(f) / SR) * (.45 * np.exp(-t / .06) + .75 * np.exp(-(t / cuerpo) ** forma))
    x = np.tanh(emp * b + toc * np.sin(2 * np.pi * 185 * t) * np.exp(-t / .016) + tic * banda(rng.standard_normal(n), *tic_hz) * np.exp(-t / .0035))
    if sucio: x = x + sucio * corte(np.tanh(9 * x) * np.exp(-t / .12), 220, 'high', 2)
    return x * env(n, .0004, 9, 1, .06)
for n, a, tg in [('Club', dict(), 'house techno'), ('Melódico', dict(f0=46, cuerpo=.33, emp=2.1, tic=.35), 'melodic techno profundo'), ('Afterlife', dict(f0=44, gota=210, tg=.034, cuerpo=.38, forma=2.8, emp=3.4, largo=.6), 'melodic techno grande'),
               ('Techno duro', dict(f0=50, gota=240, tg=.026, emp=4.5, sucio=.35, tic=.8), 'peak time'), ('Techno retumbe', dict(f0=43, gota=130, cuerpo=.5, emp=3, sucio=.12, largo=.8), 'rumble'), ('House seco', dict(f0=54, cuerpo=.18, forma=2, emp=2.2, largo=.32), 'house corto'),
               ('Deep', dict(f0=45, gota=90, tic=.12, toc=.1, emp=1.6, cuerpo=.3), 'deep suave'), ('Indie dance', dict(f0=55, gota=140, tg=.022, toc=.7, tic=.6, cuerpo=.2, emp=3), 'indie dance'), ('Minimal', dict(f0=52, gota=110, tg=.015, cuerpo=.14, tic=.25, emp=1.8, largo=.28), 'minimal'),
               ('Festival', dict(f0=49, gota=320, tg=.04, click=600, emp=4, tic=1, cuerpo=.36, forma=3, sucio=.2, largo=.6), 'edm mainstage'), ('Sub largo 808', dict(f0=41, gota=80, tg=.05, cuerpo=1.1, forma=1.4, emp=1.5, tic=.1, toc=0, largo=1.8), '808 trap'), ('Lo-fi', dict(f0=58, gota=70, tg=.02, cuerpo=.16, emp=5, tic=.15), 'lofi')]: guardar('Bombos', n, kick(**a), tg, .95, nota=round(69 + 12 * np.log2(a.get('f0', 48) / 440)))
t = T(.5); guardar('Bombos', '909', np.tanh(2 * np.sin(2 * np.pi * np.cumsum(52 + 95 * np.exp(-t / .045) + 200 * np.exp(-t / .006)) / SR) * np.exp(-t / .16)) + .25 * corte(rng.standard_normal(len(t)), 3000, 'high', 2) * np.exp(-t / .004), 'clasico house', .95)
t = T(.9); guardar('Bombos', '808 corto', np.sin(2 * np.pi * np.cumsum(50 + 60 * np.exp(-t / .012)) / SR) * np.exp(-t / .22) + .08 * np.exp(-t / .002), 'clasico', .95)

# ---------- palmas, redoblantes ----------
def palma(d=.07, a=850, b=7500, golpes=((0, 1), (.004, .7), (.008, .5)), cola=.75, largo=.45, est=.35):
    t = T(largo); e = np.exp(-t / d) * cola
    for i, g in golpes: e += np.where(t >= i, np.exp(-(t - i) / .005), 0) * g
    return corte(corte(ruido(largo) * est + ruido(largo, 1), a, 'high', 2), b, 'low', 2) * e
R = lambda x, t60, k, **q: (lambda y: y + k * reverb(y, t60, **q))(np.pad(np.broadcast_to(np.atleast_2d(x), (2, np.atleast_2d(x).shape[1])), ((0, 0), (0, int(t60 * SR)))))
AN = ((0, .8), (.010, .9), (.021, 1), (.030, .4))
for n, x, tg in [('Club', palma(), 'house'), ('909', palma(.09, 900, 8500, AN), 'clasico'), ('808', palma(.05, 700, 3800, AN, .9), 'clasico'), ('Ancha', R(palma(.06, est=1), .5, .35), 'grande'), ('Seca', palma(.03, 1000, 6500, largo=.2), 'corta minimal'),
               ('Oscura', R(palma(.08, 500, 3200), .9, .3), 'dark melodic'), ('Festival', R(np.tanh(3 * palma(.1, 600, 11000, AN)), .8, .45), 'edm grande'), ('Con cola larga', R(palma(.05), 2.2, .5), 'breakdown')]: guardar('Palmas', n, x, tg)
def caja(f=185, tono=.7, dt=.09, ru=.8, dr=.13, a=1200, b=11000, emp=1.8, largo=.45):
    t = T(largo); y = tono * (np.sin(2 * np.pi * np.cumsum(f * (1 + .8 * np.exp(-t / .008))) / SR) + .5 * np.sin(2 * np.pi * f * 1.78 * t)) * np.exp(-t / dt)
    return np.tanh(emp * (y + ru * banda(ruido(largo), a, b) * np.exp(-t / dr)))
for n, x, tg in [('909', caja(), 'clasico house'), ('808', caja(170, .8, .07, .5, .08, 2500, 9000), 'clasico'), ('Techno', R(caja(210, .5, .05, 1, .09), .4, .25), 'techno'), ('Gorda', caja(150, 1, .13, .7, .16, 700, 9000, 2.6), 'indie dance'), ('Papel', caja(240, .3, .03, .9, .05, 2500, 14000, 1.2, .2), 'minimal'), ('Festival', R(caja(195, 1, .12, 1, .2, 900, 14000, 3.5), .9, .4), 'edm grande'), ('Ochentosa', (lambda y: y * np.minimum(1, np.exp(-(np.arange(y.shape[1]) / SR - .28) / .03)))(R(caja(180, .9, .12, .8, .15), 1.4, .7)), 'gated 80')]: guardar('Redoblantes', n, x, tg)
t = T(.08); guardar('Redoblantes', 'Rim', (np.sin(2 * np.pi * 1710 * t) + .6 * np.sin(2 * np.pi * 2560 * t)) * np.exp(-t / .011), 'minimal')
guardar('Redoblantes', 'Rim con sala', R((np.sin(2 * np.pi * 1450 * t) + .6 * np.sin(2 * np.pi * 2210 * t)) * np.exp(-t / .013), 1.2, .35), 'dark')

# ---------- platillos ----------
def hat(largo, dec, base=1., met=.09, ru=.5, hp=7200):
    t = T(largo); m = sum(np.sign(np.sin(2 * np.pi * f * base * t + rng.random() * 6)) for f in (3271, 4187, 5413, 6373, 7829, 8923))
    return corte(m * met + ruido(largo) * ru, hp, 'high') * np.exp(-t / dec) * env(len(t), .001, 9, 1, .01)
for c, L in [('Platillos cerrados', [('Club', (.09, .02)), ('Corto', (.05, .009)), ('Metálico', (.1, .025, .8, .2, .15)), ('Aire', (.12, .03, 1, .01, .7, 9500)), ('Oscuro', (.1, .022, .7, .1, .5, 4500)), ('909', (.12, .035, 1.05, .15, .3)), ('808', (.08, .018, .62, .25, .02, 6000))]),
             ('Platillos abiertos', [('Club', (.4, .13)), ('Largo', (.9, .3)), ('Metálico', (.5, .16, .8, .2, .15)), ('Aire', (.45, .15, 1, .01, .7, 9000)), ('Corto', (.22, .07)), ('909', (.6, .2, 1.05, .15, .3)), ('Oscuro', (.45, .14, .7, .1, .5, 4500))])]:
    for n, a in L: guardar(c, n, hat(*a), 'hat')
for n, a in [('Ride techno', (1.6, .5, .9, .22, .12, 5200)), ('Ride suave', (1.8, .6, 1.1, .12, .2, 6500))]: guardar('Platillos y crash', n, hat(*a), 'ride')
t = T(4); guardar('Platillos y crash', 'Crash ancho', corte(ruido(4), 3500, 'high', 2) * (.7 * np.exp(-t / .9) + .5 * np.exp(-t / .12)) + .5 * hat(4, .8, .73, .15, .1, 3500), 'crash drop')
guardar('Platillos y crash', 'Crash invertido', (corte(ruido(2.2), 2500, 'high', 2) * np.exp(T(2.2) / .45))[:, :-20], 'reverse subida', recorta=0)
t = T(.09); guardar('Percusión', 'Shaker suave', banda(ruido(.09), 5000, 12000) * np.minimum(t / .02, 1) * np.exp(-t / .03), 'shaker')
guardar('Percusión', 'Shaker firme', banda(ruido(.09), 4500, 13000) * np.minimum(t / .003, 1) * np.exp(-t / .02), 'shaker')
for m, n in ((45, 'grave'), (50, 'medio'), (55, 'agudo'), (38, 'profundo')): guardar('Percusión', f'Tom {n}', motor.tom(m, .16), 'tom')
for r, f, n in ((3.51, 392, 'Campana metal'), (1.41, 247, 'Chapa'), (2.76, 587, 'Gota'), (5.4, 160, 'Tubo')): guardar('Percusión', f'{n} FM', R(fm(f, int(.4 * SR), r, 5, .06) * np.exp(-T(.4) / .09), .8, .2), 'fm metal')
t = T(.2)
for f0, f1, n in ((900, 180, 'Zap'), (3000, 300, 'Láser'), (420, 90, 'Bloop')): guardar('Percusión', n, np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / .025)) / SR) * np.exp(-t / .05), 'electro')

# ---------- efectos para transiciones: duran compases justos a 124 BPM; el estudio los estira a tu tempo ----------
B = 240 / 124
def subida(c, a=200, b=12000, res=2.2, curva=2.2, tono=0):
    s = c * B; t = T(s); u = t / s; x = filtro(ruido(s), a * (b / a) ** (u ** 1.2), res, pasos=2)
    if tono: x = x * .6 + .5 * tono * np.stack([np.sin(2 * np.pi * np.cumsum(hz(38) * 2 ** (u * 3 + d)) / SR) for d in (0, .01)])
    return x * (u ** curva * .95 + .05) * env(len(t), .01, 99, 1, .01)
for c in (1, 2, 4, 8): guardar('Subidas', f'Ruido {c} compases' if c > 1 else 'Ruido 1 compás', subida(c), 'riser', bpm=124, recorta=0)
for c in (4, 8): guardar('Subidas', f'Tonal {c} compases', subida(c, tono=.8), 'riser tonal', bpm=124, recorta=0)
def redoble(c, x):
    s = c * B; y = np.zeros((2, int(s * SR) + SR)); p = 0.
    while p < c * 16:
        u = p / (c * 16); g = .25 + .75 * u; i = int(p * B / 16 * SR); z = np.broadcast_to(np.atleast_2d(x), (2, np.atleast_2d(x).shape[1])); y[:, i:i + z.shape[1]] += z * g; p += 4 if u < .25 else 2 if u < .5 else 1 if u < .875 else .5
    y = y[:, :int(s * SR)]; return corte(y, 90, 'high', 2) * env(y.shape[1], .001, 99, 1, .01)
for c in (2, 4, 8): guardar('Subidas', f'Redoble {c} compases', redoble(c, caja(200, .7, .06, .9, .08, largo=.18)), 'snare roll buildup', bpm=124, recorta=0)
for c in (1, 2, 4):
    s = c * B; t = T(s); u = t / s; guardar('Bajadas', f'Ruido {c} compases' if c > 1 else 'Ruido 1 compás', filtro(ruido(s), 11000 * (180 / 11000) ** (u ** .8), 1.6) * (1 - u) ** 1.6, 'downlifter', bpm=124, recorta=0)
def impacto(f1=37, dec=1., osc=1., sala=3.5, k=.45, met=0):
    t = T(4); x = np.sin(2 * np.pi * np.cumsum(f1 + 110 * np.exp(-t / .05)) / SR) * np.exp(-(t / dec) ** 1.3) + .35 * filtro(ruido(4), 250 + 9000 * osc * np.exp(-t / .3), .7) * np.exp(-t / .5)
    if met: x = x + met * sum(np.sin(2 * np.pi * f * t + rng.random()) * np.exp(-t / d) for f, d in ((311, .9), (467, .7), (733, .5), (1190, .3))) * .3
    return R(np.tanh(2 * x), sala, k)
for n, a, tg in [('Boom grave', dict(), 'drop'), ('Boom oscuro', dict(osc=.25, sala=5), 'dark drop'), ('Impacto metálico', dict(met=1, dec=.6), 'afterlife'), ('Golpe corto', dict(dec=.35, sala=1, k=.25), 'seco'), ('Cine', dict(f1=33, dec=1.6, sala=6, k=.7, met=.4), 'epico intro')]: guardar('Impactos', n, impacto(**a), tg)
t = T(2.5); guardar('Impactos', 'Sub que cae', np.sin(2 * np.pi * np.cumsum(28 + 70 * np.exp(-t / .5)) / SR) * np.exp(-(t / 1.6) ** 3), 'sub drop')
for n, cs, br, tg in [('Do menor', (36, 48, 55, 60, 63), 1800, 'stab'), ('Do menor oscuro', (36, 48, 51, 55), 700, 'stab dark')]:
    m = int(1.2 * SR); y = sum(supersaw(hz(c), m, 7, 18) for c in cs); t = T(1.2); guardar('Impactos', f'Stab {n}', R(np.tanh(filtro(y, 120 + br * np.exp(-t / .18), 1.4)) * np.exp(-t / .3), 2.5, .5), tg, nota=60)
for i, (a, b, q) in enumerate([(120, 700, 1.2), (300, 2500, 1.1), (60, 260, 1.5)]):
    s = 8 * B; t = T(s); x = filtro(ruido(s), a + (b - a) * (.5 + .5 * np.sin(2 * np.pi * t / s * 2)), q) * .5; f = int(.5 * SR); x[:, :f] = x[:, :f] * np.linspace(0, 1, f) + x[:, -f:] * np.linspace(1, 0, f); guardar('Ambientes', ['Viento grave', 'Mar', 'Zumbido hondo'][i], x[:, :-f], 'textura loop', .5, recorta=0)
x = np.zeros((2, int(8 * B * SR)))
for _ in range(900): i = rng.integers(x.shape[1] - 200); x[:, i:i + 60] += rng.standard_normal((2, 60)) * np.exp(-np.arange(60) / 9) * rng.random() ** 4
guardar('Ambientes', 'Vinilo', corte(x + .004 * ruido(8 * B)[:, :x.shape[1]], 900, 'high', 1), 'crackle lofi textura', .4, recorta=0)

# ---------- grabaciones reales (VCSL, dominio publico) ----------
def leer(p, largo=6):
    x, sr = sf.read(p, always_2d=True); x = x.T.astype(float)
    if sr != SR: from math import gcd; from scipy.signal import resample_poly; g = gcd(sr, SR); x = resample_poly(x, SR // g, sr // g, axis=1)
    m = np.abs(x).max(0); i = max(0, int(np.argmax(m > .03 * m.max())) - 30); x = x[:, i:i + int(largo * SR)].copy()
    if x.shape[1] >= largo * SR - 1: k = int(.25 * largo * SR); x[:, -k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
    return x
I, M = VCSL / 'Idiophones/Struck Idiophones', VCSL / 'Membranophones/Struck Membranophones'
REAL = [('Percusión', d, p, n, 2, t) for d, p, n, t in [
    (M / 'Conga', 'Conga_HitN_v3_rr1*', 'Conga abierta', 'conga latina'), (M / 'Conga', 'Conga_HitFM_v2_rr1*', 'Conga tapada', 'conga'), (M / 'Conga', 'Quinto_HitN_v3_rr1*', 'Quinto', 'conga aguda'), (M / 'Conga', 'Tumba_HitN_v4_rr1*', 'Tumba', 'conga grave'), (M / 'Conga', 'Tumba_HitFM_v3_rr1*', 'Tumba tapada', 'conga'),
    (M / 'Bongos', 'BongoH_Hit1_v3_rr1*', 'Bongó agudo', 'bongo'), (M / 'Bongos', 'BongoL_Hit1_v3_rr1*', 'Bongó grave', 'bongo'), (M / 'Bongos', 'BongoH_HitMuted1_v3_rr1*', 'Bongó tapado', 'bongo'),
    *[(M / 'Darbuka', f'Darbuka_{k}_hit_vl2_rr1*', f'Darbuka {k}', 'oriental tribal') for k in range(1, 6)],
    *[(I / 'Cajon', f'Cajon_hit{k}_f_rr1*', f'Cajón {k}', 'cajon') for k in (1, 2, 3)],
    (I / 'Cowbells', 'Cowbell1_Hit_v4*', 'Cencerro', 'cowbell'), (I / 'Cowbells', 'Cowbell2_Muted_v3*', 'Cencerro tapado', 'cowbell'), (I / 'Claves', 'claves_ff*', 'Claves', 'clave'), (I / 'Agogo Bells', 'Agogo_High_v3*', 'Agogó agudo', 'agogo'), (I / 'Agogo Bells', 'Agogo_Low_v2*', 'Agogó grave', 'agogo'),
    (I / 'Shaker, Small', 'Mid_ShakerHighFaster_Down_rr1*', 'Shaker real ida', 'shaker'), (I / 'Shaker, Small', 'Mid_ShakerHighFaster_Up_rr1*', 'Shaker real vuelta', 'shaker'), (I / 'Cabasa', 'Cabasa1_Hit_rr1*', 'Cabasa', 'cabasa'), (I / 'Tambourine 1', 'Tamb1_Hit_v2*', 'Pandereta', 'tambourine'), (I / 'Tambourine 1', 'Tamb1_Shake_rr1*', 'Pandereta sacudida', 'tambourine'),
    (I / 'Guiro', 'guiro_short.wav', 'Güiro corto', 'guiro'), (I / 'Guiro', 'guiro_long.wav', 'Güiro largo', 'guiro'), (I / 'Woodblock', 'wood_click_ff*', 'Madera', 'woodblock'), (I / 'Woodblock', 'wood_click3_vl2*', 'Madera chica', 'woodblock'), (I / 'Triangles', 'Triangle1_Hit_v2_rr1*', 'Triángulo', 'triangle'), (I / 'Triangles', 'Triangle1_HitFM_v1_rr1*', 'Triángulo tapado', 'triangle'),
    (I / 'Anvil', 'Anvil_Hit1_v3*', 'Yunque', 'metal'), (I / 'Brake Drum', '*.wav', 'Campana de freno', 'metal'), (I / 'Flexatone', 'flexatone1.wav', 'Flexatón', 'raro'), (M / 'Frame Drum', '*.wav', 'Tambor de marco', 'tribal')]] + [
    ('Palmas', I / 'Claps', 'Clap_rr1*', 'Grupo real', 2, 'real gente'), ('Palmas', I / 'Claps', 'SoloClap_vl4*', 'Persona sola', 1.5, 'real'),
    ('Redoblantes', M / 'Snare Drum, Modern 1', 'Snare2_HitSN_v9_rr1*', 'Acústico 1', 2, 'real banda'), ('Redoblantes', M / 'Snare Drum, Modern 2', 'Snare3M_HitSN_v5_rr1*', 'Acústico 2', 2, 'real banda'), ('Redoblantes', M / 'Snare Drum, Modern 3', 'Snare4_rimshot_v4_rr1*', 'Rimshot', 2, 'real'), ('Redoblantes', M / 'Snare Drum, Modern 2', 'Snare3M_Xstick_v2_rr1*', 'Aro', 1, 'real cross stick'), ('Redoblantes', M / 'Snare Drum, Modern 2', 'Snare3M_rollSN_v4*', 'Redoble real', 5, 'roll'),
    ('Bombos', M / 'Bass Drum 1', '*.wav', 'Orquesta', 3, 'cine real'), ('Bombos', M / 'Bass Drum 2', '*.wav', 'Orquesta 2', 3, 'cine real'),
    ('Platillos cerrados', I / 'Hi-Hat Cymbal', 'HiHat_HitC_v3_rr1*', 'Real', 1, 'banda'), ('Platillos cerrados', I / 'Hi-Hat Cymbal', 'HiHat_Close_rr1*', 'Pedal real', 1, 'banda'), ('Platillos abiertos', I / 'Hi-Hat Cymbal', 'HiHat_HitO_rr1*', 'Real', 3, 'banda'),
    ('Platillos y crash', I / 'Suspended Cymbal 1', 'susCymb1_hit_fff1*', 'Crash real', 6, 'crash'), ('Platillos y crash', I / 'Suspended Cymbal 1', 'susCymb1_hit_bell_fff1*', 'Campana de ride', 4, 'ride'), ('Subidas', I / 'Suspended Cymbal 1', 'susCymb1_cresc_4s*', 'Platillo real crece', 8, 'swell'), ('Subidas', I / 'Suspended Cymbal 1', 'susCymb1_cresc_2s*', 'Platillo real crece corto', 5, 'swell'),
    ('Ambientes', I / 'Suspended Cymbal 1', 'susCymb1_bow_13*', 'Platillo con arco', 8, 'cine'), ('Ambientes', I / 'Mark Trees', 'windchimes_random*', 'Llamador de ángeles', 8, 'campanitas'), ('Ambientes', I / 'Mark Trees', 'windchimes_desc1*', 'Cortina que baja', 6, 'campanitas'), ('Impactos', I / 'Gong 1', '*.wav', 'Gong', 8, 'cine')] + [
    ('Voces y vientos', VCSL / 'Aerophones/Lip Aerophones/Didgeridoo', f'Didgeridoo1_{a}_Main*', f'Didgeridú {b}', 7, 'tribal organico') for a, b in (('Sus2', 'largo'), ('Phrase1', 'frase 1'), ('Phrase5', 'frase 2'), ('Bark1', 'ladrido'))]
for c, d, p, n, l, tg in REAL:
    L = sorted(d.rglob(p))
    if not L: print('falta', d.name, p); continue
    guardar(c, n, leer(max(L, key=lambda q: q.stat().st_size) if p == '*.wav' else L[0], l), tg, lic='vcsl')

# ---------- loops ----------
for p in sorted(WAIV.rglob('*.mp3')):
    bpm = int(re.match(r'(\d+)bpm', p.name)[1]); x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(p), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2).T
    k = int(round(x.shape[1] / SR / (240 / bpm))) or 1; k = min(k, 4); n = int(round(k * 240 / bpm * SR)); x = x[:, :n] if x.shape[1] >= n else np.pad(x, ((0, 0), (0, n - x.shape[1])))
    guardar('Loops de batería', f'House {bpm} · {p.stem[-4:]}', x, 'loop house', .85, 'waiv', bpm=bpm, comp=k, recorta=0)
def loop(n, pasos, bpm=124, comp=1, tg=''):
    N = int(round(comp * 240 / bpm * SR)); y = np.zeros((2, N))
    for x, pat, g in pasos:
        x = np.atleast_2d(x); x = np.broadcast_to(x, (2, x.shape[1]))
        for i, ch in enumerate(pat * (16 * comp // len(pat))):
            if ch == '-': continue
            j = int((i + (.12 if i % 2 else 0)) * 15 / bpm * SR); v = g * (1 if ch == 'x' else int(ch) / 9); z = x * v; m = min(z.shape[1], N); a = min(m, N - j); y[:, j:j + a] += z[:, :a]; y[:, :m - a] += z[:, a:m]      # la cola da la vuelta: cierra perfecto
    guardar('Loops de percusión', n, np.tanh(y), 'loop ' + tg, .8, bpm=bpm, comp=comp, recorta=0)
S_ = lambda i: leer(SAL / next(s['f'] for s in SON if s['id'] == i), 2)
sh1, sh2, cg, ct, tu, bo, da, db, ma, ce, ho = S_('percusion-shaker-real-ida'), S_('percusion-shaker-real-vuelta'), S_('percusion-conga-abierta'), S_('percusion-conga-tapada'), S_('percusion-tumba'), S_('percusion-bongo-agudo'), S_('percusion-darbuka-1'), S_('percusion-darbuka-3'), S_('percusion-madera'), S_('percusion-cencerro-tapado'), S_('platillos-abiertos-club')
loop('Shaker con swing', [(sh1, '9-5-', .7), (sh2, '-4-3', .6)], tg='shaker'); loop('Congas latinas', [(ct, 'x--5--x---x--5--', .5), (cg, '---x------x---x-', .6), (tu, '------x---------', .7)], comp=1, tg='latina tech house'); loop('Tribal darbuka', [(da, 'x-----x---x-----', .8), (db, '--5x--5--x--5-x5', .6)], comp=1, tg='oriental organico')
loop('Bongó y madera', [(bo, 'x--x--x---x-x---', .6), (ma, '----x--x----x---', .4)], tg='organico'); loop('Cencerro indie', [(ce, 'x-x--x-xx-x--x--', .55), (sh1, '--9---9---9---9-', .5)], tg='indie dance'); loop('Platillos a contratiempo', [(ho, '--x---x---x---x-', .7), (hat(.09, .02), '7353735373537353', .5)], tg='hats')
loop('Hats rápidos techno', [(hat(.07, .014, .8, .2, .15), 'x5x5x5x5x5x5x5x5', .6), (hat(.4, .1), '--x---x---x---x-', .6)], tg='techno')

# ---------- instrumentos grabados nota por nota ----------
NOTA = {n: i for i, n in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
def altura(x):
    """La nota que de verdad suena, por autocorrelación. El nombre del archivo da la letra; esto, la octava."""
    y = x.mean(0)[int(.1 * SR):int(.6 * SR)] * 1.; y -= y.mean(); y *= np.hanning(len(y)); n = 2 ** 17
    a = np.fft.irfft(np.abs(np.fft.rfft(y, n)) ** 2)[:SR // 28]; a /= a[0]; i0 = SR // 2600; c = np.arange(i0, len(a) - 1); c = c[(a[c] > a[c - 1]) & (a[c] >= a[c + 1])]
    if not len(c): return np.nan
    c = c[np.argmax(a[c] > .85 * a[c].max())]; c = c + .5 * (a[c - 1] - a[c + 1]) / (a[c - 1] - 2 * a[c] + a[c + 1]); return 69 + 12 * np.log2(SR / c / 440)      # con decimales
def inst(a):
    n, d, pat, tg, largo, paso, oct_, bucle = a; Z = {}
    for p in sorted(Path(d).rglob('*.wav')):
        m = re.search(pat, p.name)
        if m: Z.setdefault(12 * int(m[2]) + 12 + NOTA[m[1]], p)
    base = re.sub(r'[^a-z0-9]+', '-', n.lower().translate(str.maketrans('áéíóúñ', 'aeioun'))); ks = sorted(Z); el = []
    for k in ks:
        if not el or k - el[-1] >= paso: el.append(k)
    if not el: return dict(n=n, zonas=[])
    X = {k: leer(Z[k], largo) for k in el}
    if oct_ is None: oct_ = 12 * int(round(np.nanmedian([altura(X[k]) - k for k in el]) / 12))
    pico = max(np.abs(x).max() for x in X.values()); zs = []
    for k in el:
        x = X[k]; x = x.mean(0, keepdims=True) if largo > 3 else x; f = f's/i-{base}-{k + oct_}.wav'; sf.write(SAL / f, (x / max(np.abs(x).max(), .25 * pico) * .8).T, SR, subtype='PCM_16'); d = altura(x) - k - oct_; zs.append([int(k + oct_) + (round(float(d), 2) if .05 < abs(d) < .8 else 0), f])      # corrige la afinación real
    return dict(id='i-' + base, n=n, t=tg, zonas=zs, lic='vcsl')
CH, EL = VCSL / 'Chordophones', VCSL / 'Electrophones/TX81Z'; NN = r'([A-G]#?)(-?\d)'
LI = [('Piano de cola', CH / 'Zithers/Grand Piano, Steinway B/Sus', rf'_{NN}_vl3', 'piano', 7, 5, None, 0), ('Piano vertical', CH / 'Zithers/Upright Piano, Yamaha/Sustains', rf'_{NN}_vl2', 'piano intimo', 6, 5, None, 0), ('Piano eléctrico FM', EL / 'FM Piano', rf'_{NN}_vl2', 'rhodes 80', 5, 5, None, 0), ('Clavisinte', EL / 'Clavisynth', rf'_{NN}_vl2', 'clavi 80', 4, 5, None, 0), ('Piano digital', EL / 'Piano 1', rf'_{NN}_vl2', 'piano 80', 5, 5, None, 0),
      ('Arpa', CH / 'Composite Chordophones/Concert Harp', rf'_{NN}_mf', 'cuerda pluck', 5, 5, None, 0), ('Dan Tranh', CH / 'Zithers/Dan Tranh', rf'^{NN}_f_', 'oriental cuerda', 4, 4, None, 0), ('Salterio con arco', CH / 'Zithers/Psaltery, Bowed and Plucked/LongBow', rf'_{NN}_', 'cuerda arco cine', 5, 3, None, 0), ('Salterio punteado', CH / 'Zithers/Psaltery, Bowed and Plucked/Pluck', rf'_{NN}_', 'pluck', 4, 3, None, 0),
      ('Vibráfono', I / 'Vibraphone', rf'hard_{NN}_v2', 'mallet', 5, 4, None, 0), ('Vibráfono con arco', I / 'Vibraphone', rf'bowed_{NN}_', 'pad cine', 6, 3, None, 0), ('Marimba', I / 'Marimba', rf'_{NN}_med', 'mallet madera', 2.5, 4, None, 0), ('Balafón', I / 'Balafon/Traditional Mallet', rf'{NN}', 'africa mallet', 2, 3, None, 0), ('Glockenspiel', I / 'Glockenspiel', rf'medium_{NN}_', 'campanitas', 3, 4, None, 0),
      ('Campanas tubulares', I / 'Tubular Bells 1', rf'_{NN}_f', 'campana epico', 7, 3, None, 0), ('Campanas de mano', I / 'Hand Chimes', rf'_{NN}_', 'campana suave', 5, 4, None, 0), ('Kalimba', VCSL / 'Idiophones/Plucked Idiophones/Kalimba, Kenya', rf'_{NN}_', 'africa organico', 3, 2, None, 0), ('Órgano de tubos', VCSL / 'Aerophones/Edge-blown Aerophones/Pipe Organ/Loud', rf'_{NN}', 'iglesia epico', 7, 5, None, 0), ('Órgano suave', VCSL / 'Aerophones/Edge-blown Aerophones/Pipe Organ/Quiet', rf'_{NN}', 'iglesia pad', 7, 5, None, 0),
      ('Saxo tenor', VCSL / 'Aerophones/Reed Aerophones/Tenor Saxophone/Vibrato', rf'_{NN}_var', 'viento', 5, 4, None, 0), ('Copas de cristal', VCSL / 'Idiophones/Friction Idiophones/Wine Glasses', rf'_{NN}_Slow.*[Mm]ain', 'pad etereo', 6, 3, None, 0)]
# ---------- chelos: una sección real (VSCO 2 CE, dominio público) ----------
def chelos():
    """Largos: dos grabaciones por nota (arco suave y arco fuerte) y un tramo que se repite fundido, para sostener lo que haga falta."""
    if not VSCO: return []
    from scipy.signal import resample_poly
    D = VSCO / 'Strings/Cello Section'; R = []
    def abrir(p, seg):
        x, sr = sf.read(p, always_2d=True); x = x.T.astype(float)
        if sr != SR: g = np.gcd(sr, SR); x = resample_poly(x, SR // g, sr // g, axis=1)
        x = corte(x, 35, 'high', 2); m = np.abs(x).max(0); i = max(0, int(np.argmax(m > .03 * m.max())) - 60); x = x[:, i:i + int(seg * SR)]; return np.pad(x, ((0, 0), (0, int(seg * SR) - x.shape[1])))
    rms = lambda x: np.sqrt((x ** 2).mean())
    def notas(sub, pat): return {12 * int(m[2]) + 12 + NOTA[m[1]] + 12: p for p in sorted((D / sub).glob('*.wav')) if (m := re.match(pat, p.name))}      # sus octavas empiezan una más abajo
    def escribe(b, k, q, x): f = f's/i-{b}-{k}{q}.wav'; sf.write(SAL / f, (x + (rng.random(x.shape) - rng.random(x.shape)) / 32768).T.clip(-1, 1), SR, subtype='PCM_16'); return f
    A, Z, F = 1.9, 4.3, .7; a, z, f = (int(v * SR) for v in (A, Z, F)); S, L = notas('susvib', r'susvib_([A-G]#?)(\d)_v1_1'), notas('susvib', r'susvib_([A-G]#?)(\d)_v3_1'); zs = []
    def bucle(x, nivel):
        e = np.sqrt(np.convolve((x ** 2).mean(0), np.ones(SR // 2) / (SR // 2), 'same')); x = x * np.clip(e[a:z].mean() / np.maximum(e, 1e-5), .5, 2) ** (np.clip((np.arange(x.shape[1]) - a / 2) / a, 0, 1) * .85)      # el sostén queda parejo y la vuelta no se nota
        t = np.linspace(0, np.pi / 2, f); y = x[:, :z].copy(); y[:, z - f:] = x[:, z - f:z] * np.cos(t) + x[:, a - f:a] * np.sin(t); return y * nivel / rms(y[:, a:])
    for k in sorted(S):
        s, l = abrir(S[k], 5.5), abrir(L[k], 5.5); d = altura(l) - k; d = 0 if not abs(d) < .8 else round(float(d), 2)
        zs.append([k + (d if abs(d) > .05 else 0), escribe('chelos', k, 's', bucle(s, .075)), escribe('chelos', k, 'f', bucle(l, .15))])
    R.append(dict(id='i-chelos', n='Chelos', t='cuerdas arco cine emotivo real', zonas=zs, bucle=[A, Z], fuerza=1, lic='vsco'))
    for nom, b, sub, pre, seg, tg in (('Chelos cortos', 'chelos-cortos', 'spic', 'spic', 1.6, 'cuerdas staccato ritmo cine real'), ('Chelos pellizcados', 'chelos-pellizcados', 'pizzT', 'pizzT', 2.2, 'cuerdas pizzicato pluck real')):
        s, l = (notas(sub, pre + rf'_([A-G]#?)(\d)_v{v}_RR1') for v in (1, 2)); zs = []
        for k in sorted(s):
            x, y = abrir(s[k], seg), abrir(l[k], seg); fa = np.linspace(1, 0, int(.3 * SR)); x[:, -len(fa):] *= fa; y[:, -len(fa):] *= fa; zs.append([k, escribe(b, k, 's', x / np.abs(x).max() * .35), escribe(b, k, 'f', y / np.abs(y).max() * .7)])
        R.append(dict(id='i-' + b, n=nom, t=tg, zonas=zs, fuerza=1, lic='vsco'))
    return R
if __name__ == '__main__':
    with ThreadPoolExecutor(3) as ex: INS = [i for i in ex.map(inst, LI) if i['zonas'] or print('sin notas', i['n'])]
    INS += chelos()
    (SAL / 'libreria.json').write_text(json.dumps(dict(sonidos=SON, instrumentos=INS, licencias=dict(vcsl='Versilian Community Sample Library, CC0', vsco='VSCO 2 Community Edition, Versilian Studios, CC0', waiv='WaivOps EDM-HSE, Patchbanks, CC BY 4.0')), ensure_ascii=False, separators=(',', ':')))
    print(len(SON), 'sonidos,', len(INS), 'instrumentos'); [print(i['n'], [z[0] for z in i['zonas']]) for i in INS]
