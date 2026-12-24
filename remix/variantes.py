"""Alternativas de cada sonido para elegir en la mesa. Se corre despues de delectrico.py.

    python remix/variantes.py "CANCION.mp3" "CARPETA" TONO [pistas]     (un tono por vez; el ritmo sale con el tono 0)

    python remix/variantes.py unir "CARPETA"                    (al final: suma todo al indice de la mesa)
    python remix/variantes.py compactar "CARPETA"               (guarda una sola vez los bloques que se repiten)

Cada alternativa sale en un solo archivo y al mismo volumen que la original, para comparar parejo."""
import sys, runpy, json
from pathlib import Path
def _compacto(a):
    """Un kick repite los mismos 4 compases decenas de veces: se guarda uno y el indice apunta siempre a ese."""
    import subprocess, numpy as np
    ruta, idx, clase, claves = a; ruido = clase == 'ruido'; suave = clase == 'largo'; dat = Path(ruta).read_bytes(); hechos, buf, out, por = [], b'', [], {}; SR_, PA = 44100, 240 / 124 * 44100 / 16
    for q, cl in zip(idx, claves):
        if not q: out.append(0); continue
        if cl in por: out.append(por[cl]); continue
        c = dat[q[0]:q[0] + q[1]]; r = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'mp3', '-i', '-', '-f', 'f32le', '-ac', '1', '-'], input=c, capture_output=True, check=True).stdout
        x = np.frombuffer(r, '<f4')[1105 + 2646:]; n = int(64 * PA); x = np.pad(x[:n], (0, max(0, n - len(x))))
        pasos = np.array([np.sqrt((x[int(i * PA):int((i + 1) * PA)] ** 2).mean()) for i in range(64)]); v = 1024 if ruido else 4096
        F = np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(x, v)[::v // 2] * np.hanning(v)))
        if suave: h = np.arange(F.shape[1]) * SR_ / v; b_ = [int(np.searchsorted(h, 60 * 2 ** (i / 12))) for i in range(78)]; F = np.sqrt(np.stack([(F[:, p:max(q_, p + 1)] ** 2).sum(1) for p, q_ in zip(b_, b_[1:])], 1))     # por nota, sin mirar la fase
        if ruido: cor = np.unique(np.geomspace(1, F.shape[1] - 1, 26).astype(int)); F = np.sqrt(np.add.reduceat(F ** 2, cor, axis=1))
        F = F.ravel() / (np.linalg.norm(F) + 1e-9); uso = None
        for p2, F2, pos in hechos:
            if np.abs(pasos - p2).max() < (.45 if suave else .2) * max(pasos.max(), p2.max()) and F @ F2 > (.95 if suave else .965): uso = pos; break
        if uso is None: uso = [len(buf), len(c)]; buf += c; hechos.append((pasos, F, uso))
        out.append(uso); por[cl if cl is not None else object()] = uso
    Path(ruta).write_bytes(buf); return out, len(dat), len(buf), len(hechos)
if sys.argv[1] == 'compactar':
    from concurrent.futures import ProcessPoolExecutor
    f = Path(sys.argv[2]) / 'mesa' / 'pistas.json'; I = json.loads(f.read_text()); aud = f.parent / I.get('carpeta', 'audio'); T = []
    d_ = {}; fu = (Path(__file__).parent / 'delectrico.py').read_text(); exec(fu[fu.index('LUZ, ESTR, OSC'):fu.index('assert len(arm)')], d_); arm = d_['arm']; NB = len(arm) // 4
    canta = lambda b: b in range(32, 56) or b in range(88, 96) or b in range(144, 160); hay = lambda b: 32 <= b < 168 and not canta(b) and not (56 <= b < 72 or 112 <= b < 136)
    def claves(k):                                                  # sonidos largos: dos bloques son iguales si tienen los mismos acordes y vienen del mismo acorde
        if k in ('coro', 'colchon'): return [(tuple(arm[b - 1:b + 4]), b == 24, b + 4 >= 176) if 24 <= b < 176 else None for b in range(0, NB * 4, 4)]
        if k == 'lead': return [tuple(hay(c) for c in range(b - 1, b + 4)) if any(hay(c) for c in range(b, b + 4)) else None for b in range(0, NB * 4, 4)]
        if k == 'sinte': return [next(((b - e, k) for e in (72, 80, 96, 136, 160) if e <= b < e + 8), None) for b in range(0, NB * 4, 4)]
        return [None] * NB
    for k, V in I['variantes'].items():
        for v, d in V.items():
            for t in ([None] if isinstance(d['idx'], list) else list(d['idx'])): T.append((k, v, t, str(aud / f'x-{k}-{v}{"" if t is None else "_" + str(t)}.mp3'), d['idx'] if t is None else d['idx'][t]))
    with ProcessPoolExecutor(4) as ex: R = list(ex.map(_compacto, [(r, i, 'ruido' if k in ('kick', 'palmas', 'percus', 'platillos', 'loop', 'golpes') else 'largo' if k in ('sinte', 'lead', 'coro', 'colchon') else 'nota', claves(k)) for k, v, t, r, i in T]))
    for (k, v, t, _, _), (o, a, b, n) in zip(T, R):
        if t is None: I['variantes'][k][v]['idx'] = o
        else: I['variantes'][k][v]['idx'][t] = o
        if t in (None, '0'): print(k, v, a >> 10, '->', b >> 10, 'KB', n, 'bloques')
    f.write_text(json.dumps(I, separators=(',', ':'), ensure_ascii=False)); print('total', sum(r[1] for r in R) >> 20, '->', sum(r[2] for r in R) >> 20, 'MB'); sys.exit()
if sys.argv[1] == 'unir':
    base = Path(sys.argv[2]); f = base / 'mesa' / 'pistas.json'; I = json.loads(f.read_text()); tono0 = json.loads((base / 'variantes_0.json').read_text())
    otros = {t: json.loads((base / f'variantes_{t}.json').read_text()) for t in I['tonos']}
    for k, V in tono0.items():
        for v, d in V.items():
            if v in otros[I['tonos'][-1]].get(k, {}): d.update(gan={t: otros[t][k][v]['gan'] for t in otros}, idx={t: otros[t][k][v]['idx'] for t in otros})
    I['variantes'] = tono0; f.write_text(json.dumps(I, separators=(',', ':'), ensure_ascii=False)); sys.exit()
AQUI = Path(__file__).parent; sys.path.insert(0, str(AQUI))
fuente = (AQUI / 'delectrico.py').read_text().split("if sys.argv[4:]")[0]      # reusa herramientas y mapa, sin renderizar de nuevo
TONO = int(sys.argv[3]); SOLO = sys.argv[4].split(',') if len(sys.argv) > 4 else None; sys.argv = sys.argv[:3] + ['0']
exec(compile(fuente, str(AQUI / 'delectrico.py'), 'exec'))
import motor; rng = motor.rng = np.random.default_rng(23 + TONO)
TR = TONO
T_ = lambda n: np.arange(n) / SR
sw = lambda s, k=0: s                                               # sin swing: todo cae justo con el kick
hum = lambda a=.16: 1 - a + 2 * a * rng.random()
LUGAR_VOZ = [b for b in KICK if b in range(32, 56) or b in range(88, 96) or b in range(144, 160)]
OCUPA = [b for b in KICK if 16 <= b < 178]

# ---------- kick ----------
def kick(f0, barrido, tb, cuerpo, forma, click, empuje, largo=.46, corta=20000):
    n = int(largo * SR); t = T_(n); f = f0 + barrido * np.exp(-t / tb) + 380 * np.exp(-t / .0045)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-(t / cuerpo) ** forma)
    x += motor.corte(rng.standard_normal(n), [1500, 9000], 'band', 2) * np.exp(-t / .004) * click
    x = np.tanh(empuje * x) / np.tanh(empuje); return (motor.corte(x, corta, 'low', 2) if corta < 20000 else x) * env(n, .0004, 9, 1, .06)
def todos(k, x):
    for g in golpes: poner(k, x, 0, g * 4)
def kick_profundo(): todos('kick', kick(45, 95, .04, .33, 2.4, .18, 1.5, .48, 5000))
def kick_seco(): todos('kick', kick(54, 170, .02, .13, 1.6, .75, 2.4, .26))
def kick_retumbe():
    x = kick(49, 130, .026, .2, 2, .5, 2.6); todos('kick', x)
    n = int(.98 * ST); t = T_(n)                                     # la cola grave que rueda entre golpes, tipica del techno
    r = motor.corte(np.tanh(3 * np.sin(2 * np.pi * 46 * t)) + .5 * rng.standard_normal(n), 95, 'low') * env(n, .012, .06, .5, .02)
    for g in golpes:
        for s, v in ((1, .30), (2, .44), (3, .36)): poner('kick', r, 0, g * 4 + s, v)
def kick_roto():
    x = np.clip(4.5 * kick(51, 180, .024, .22, 1.8, .6, 2), -1, 1); todos('kick', motor.corte(x + .25 * np.tanh(6 * motor.corte(x, 900, 'high', 2)), 9000, 'low', 2))

# ---------- palmas ----------
def en_2y4(k, x, extra=True, d=0):
    for b in KICK:
        if 16 <= b < 176:
            for q in (1, 3): poner(k, x, b, q * 4 + d)
            if extra and b % 4 == 3: poner(k, x, b, 15, .35)
def palmas_909():
    n = int(.3 * SR); t = T_(n); e = sum(np.where(t >= d, np.exp(-(t - d) / .003), 0) * g for d, g in ((0, 1), (.004, .7), (.008, .5))) + .8 * np.exp(-t / .05)
    en_2y4('palmas', motor.corte(rng.standard_normal(n), [900, 5200], 'band', 2) * e * np.ones((2, 1)) + .25 * motor.corte(rng.standard_normal((2, n)), 5000, 'high', 2) * e)
def palmas_caja():
    n = int(.24 * SR); t = T_(n); x = (np.sin(2 * np.pi * 195 * t) * np.exp(-t / .035) + .6 * np.sin(2 * np.pi * 332 * t) * np.exp(-t / .02)) + motor.corte(rng.standard_normal((2, n)), 1800, 'high', 2) * np.exp(-t / .06) * .8
    en_2y4('palmas', np.tanh(1.8 * x) * env(n, .0005, 9, 1, .03))
def palmas_grandes():
    x = np.zeros((2, int(1.1 * SR)))
    for d, g, p in ((0, 1, 0), (.004, .5, -.8), (.007, .5, .8), (.011, .3, -.4), (.014, .3, .4)):
        c = palmas(); i = int(d * SR); x[0, i:i + c.shape[1]] += c[0] * g * (1 - max(p, 0)); x[1, i:i + c.shape[1]] += c[1] * g * (1 + min(p, 0))
    en_2y4('palmas', x + .55 * reverb(x, .9), False)
def palmas_chasquido():
    n = int(.12 * SR); t = T_(n); x = motor.corte(rng.standard_normal((2, n)), [1700, 4200], 'band', 2) * (np.exp(-t / .006) + .5 * np.where(t > .005, np.exp(-(t - .005) / .02), 0))
    en_2y4('palmas', x)

# ---------- percusion y platillos ----------
def pan(x, p): x = np.atleast_2d(x); return np.stack([x[0] * (1 - max(p, 0)), x[-1] * (1 + min(p, 0))])
def relleno(b, sonidos):
    if b in CORTA or b % 8 == 7:
        for j, s in enumerate((12, 13, 14, 15)): poner('percus', sonidos[j % len(sonidos)], b, s, .4 + .1 * j)
def percus_techno():
    """Toms graves afinados con el bajo, rim y ruido corto: hipnotico y derecho, sin aire afro."""
    a, b_, c, r, sh = tom(38 + 12 + TR, .1), tom(45 + TR, .09), tom(57 + TR, .05), rim(), shaker(); n = int(.05 * SR); tic = motor.corte(rng.standard_normal((2, n)), 8500, 'high', 2) * np.exp(-T_(n) / .008)
    for b in KICK:
        if b >= 16:
            for s, x, g, p in ((3, a, .5, 0), (6, b_, .42, -.25), (11, a, .5, 0), (14, c, .3, .3)): poner('percus', pan(x, p), b, s, g * hum(.08))
            if b % 2: poner('percus', pan(b_, .25), b, 9, .32)
        for s in (4, 10) if b % 2 else (4, 13): poner('percus', pan(r, .35), b, s, .3 * hum(.1))
        for s in range(16): poner('percus', tic, b, s, (0, .16, .3, .2)[s % 4] * hum(.12))
        if b in DROP or 104 <= b < 112:
            for s in (2, 6, 10, 14): poner('percus', sh, b, s, .34)
        relleno(b, (a, b_, a, c))
def percus_minima():
    r, sh = rim(), shaker()
    for b in KICK:
        for s in range(16): poner('percus', sh, b, s, (.1, .1, .34, .16)[s % 4] * hum(.12))
        for s in (7, 12) if b % 2 else (7,): poner('percus', pan(r, .3), b, s, .4)
def percus_indie():
    """Cencerro, pandereta y bongos secos: indie dance de banda."""
    cb = muestra('drum_cowbell'); n = int(.11 * SR); t = T_(n)
    pand = motor.corte(sum(np.sin(2 * np.pi * f * t + f) for f in (6100, 7350, 8900, 10300)) * .2 + rng.standard_normal((2, n)) * .5, 5500, 'high', 2) * (np.exp(-t / .012) + .4 * np.where(t > .03, np.exp(-(t - .03) / .02), 0))
    bo = [tom(m + TR, .06) for m in (62, 69)]
    for b in KICK:
        for s in range(16): poner('percus', pand, b, s, (.24, .12, .4, .16)[s % 4] * hum())
        if b >= 16:
            for s in (0, 3, 6, 10, 12): poner('percus', pan(cb, -.35), b, s, .26 * hum(.1))
            for s, i in ((2, 0), (5, 1), (7, 0), (11, 1), (13, 0), (14, 1)): poner('percus', pan(bo[i], .4), b, s, .3 * hum())
        relleno(b, (bo[1], bo[1], bo[0], bo[0]))
def platos(oh, ch, patron, ride=None, g_oh=1.0):
    for b in KICK:
        if b >= 8:
            for q in range(4): poner('platillos', oh, b, q * 4 + 2, g_oh * (1 if b in DROP else .75))
        for s in range(16): poner('platillos', ch, b, s, patron[s % 4] * hum(.1))
        if ride is not None and b in DROP:
            for q in range(4): poner('platillos', ride, b, q * 4, .4)
def platillos_909(): platos(platillo(.34, .13, 1.12), platillo(.06, .022, 1.12), (.3, .3, 0, .3), platillo(.6, .2, .72))
def platillos_cerrados(): platos(platillo(.12, .04), platillo(.05, .012), (.5, .28, .6, .36), None, .7)
def platillos_oscuros(): platos(motor.corte(platillo(.22, .07, .7), 9000, 'low', 2), motor.corte(shaker(), 8000, 'low', 2), (.4, .3, .2, .5), None, 1)
def loop_banda():
    r = salida / 'estirado_drums_124_0.wav'; b0 = cargar(separar('htdemucs_ft') / 'drums.wav')
    x = motor.corte(b0, 260, 'high', 4); i0 = int(round(MARGEN)); x = np.concatenate([x[:, :i0], motor.cuadrar(x[:, i0:], ST, 1500)], axis=1)
    for b in range(24, 172, 8):
        if b in range(56, 72) or b in range(112, 136): continue
        pegar('loop', x, 59 if b in DROP else 12, 8, b)

# ---------- bajo ----------
def linea(k, patron, son, turno=True):
    """patron(compas, paso) -> (semitonos sobre la raiz, largo en pasos, acento) o None"""
    c = {}
    for b in OCUPA:
        con = b in LUGAR_VOZ; r = BAJO[arm[b]] if con else 38
        for s in range(16):
            q = patron(b, s)
            if not q: continue
            d, l, a = q; m = r + d
            if turno and b % 4 == 3 and not con and s >= 12: m = (38, 36, 41, 36)[s - 12]
            if (m, l, a) not in c: c[m, l, a] = son(nota(m), int(l * ST * .98), a)
            poner(k, c[m, l, a], b, s)
def bajo_redondo():
    def son(f, n, a): t = T_(n); return np.tanh(1.6 * (np.sin(2 * np.pi * f * t) + .28 * np.sin(4 * np.pi * f * t) + .12 * np.sin(6 * np.pi * f * t) * np.exp(-t / .04))) * env(n, .004, .2, .7, .02) * a
    linea('bajo', lambda b, s: None if s % 4 == 0 else (12 if s == 14 else 0, 1, (0, .7, 1, .85)[s % 4]), son)
def bajo_acido():
    def son(f, n, a):
        t = T_(n); x = saw(f, n) * .8; x = filtro(np.tanh(1.4 * x), 160 + 2600 * a ** 2 * np.exp(-t / .07), 9)[0]
        return np.tanh(2.2 * x + .7 * np.sin(2 * np.pi * f * t)) * env(n, .002, .15, .6, .015)
    P1 = {1: (0, .6), 2: (0, 1), 3: (12, .7), 5: (0, .5), 6: (3, .9), 7: (0, .6), 9: (0, .6), 10: (12, 1), 11: (0, .5), 13: (10, .8), 14: (0, 1), 15: (7, .6)}
    linea('bajo', lambda b, s: (P1[s][0], 1, P1[s][1]) if s in P1 else None, son)
def bajo_reese():
    def son(f, n, a):
        t = T_(n); x = sum(saw(f * 2 ** (c / 1200), n, rng.random()) for c in (-16, -5, 6, 17)) / 3; x = filtro(x, 380 + 500 * np.sin(np.pi * np.minimum(t * SR / n, 1)), 1.4)[0]
        return np.tanh(1.7 * (x + .7 * np.sin(2 * np.pi * f * t))) * env(n, .008, 9, 1, .03) * a
    linea('bajo', lambda b, s: {2: (0, 2, 1), 6: (0, 2, .95), 10: (0, 2, 1), 14: (0 if b % 2 else 12, 2, .95)}.get(s), son, False)
def bajo_galope():
    linea('bajo', lambda b, s: None if s % 4 in (0, 1) and s % 8 != 5 else (12 if s in (7, 15) else 0, 1, (0, .5, 1, .8)[s % 4]), lambda f, n, a: golpe_directo(f, n, a))
def golpe_directo(f, n, a):
    t = T_(n); x = filtro(np.tanh(1.8 * (np.sign(np.sin(2 * np.pi * f * t)) * .5 + .6 * saw(f, n))), 130 + 2300 * a * np.exp(-t / .03), 1.8)[0]
    return np.tanh(2.4 * (.8 * x + .8 * np.sin(2 * np.pi * f * t))) * env(n, .001, .09, .4, .012)
def bajo_octavas():
    def son(f, n, a):
        t = T_(n); x = .5 * np.sign(np.sin(2 * np.pi * f * t) + .25) + .4 * saw(f * 1.004, n); x = filtro(x, 200 + 1500 * a * np.exp(-t / .09), 1.5)[0]
        return np.tanh(1.7 * (x + .6 * np.sin(2 * np.pi * f * t))) * env(n, .002, .2, .5, .02) * a
    P1 = {0: (0, 1, .7), 2: (12, 1, 1), 3: (0, 1, .7), 5: (0, 1, .8), 6: (12, 1, 1), 8: (0, 1, .7), 10: (12, 1, 1), 11: (7, 1, .7), 13: (10, 1, .8), 14: (12, 2, 1)}
    linea('bajo', lambda b, s: P1.get(s), son)

# ---------- guitarra distorsionada ----------
def base_gtr(tono_extra=0):
    g = cargar(separar('htdemucs_6s') / 'guitar.wav', TONO + tono_extra); x = np.zeros((2, N)); P['tmp'] = np.zeros((2, N))
    for b in (72, 76, 80, 84, 96, 100, 136, 140, 160, 164): pegar('tmp', g, 4, 4, b)
    pegar('tmp', g, 59, 8, 88); pegar('tmp', g, 59, 16, 144)
    x = fx(P.pop('tmp'), HighpassFilter(70 if tono_extra else 150), Compressor(-26, 4, 8, 140)); return x / np.abs(x).max()
def compuerta(x, pat):
    g = np.zeros(N)
    for b in DROP:
        for s in range(16): g[int(round(b * B + s * ST)):int(round(b * B + (s + 1) * ST))] = pat[s]
    return x * oaconvolve(g, np.hanning(353) / np.hanning(353).sum(), mode='same')
def ancho(y, ms=.013): y = y.copy(); y[1] = .55 * y[1] + .7 * np.roll(y[0], int(ms * SR)); return y
def gtr_muro(): P['guitarra_dist'] = ancho(distorsion(base_gtr(), 26), .019)                        # sin cortar: pared de sonido
def gtr_octava():
    y = distorsion(base_gtr(), 12) * .6 + distorsion(base_gtr(-12), 18); P['guitarra_dist'] = ancho(compuerta(y, [1, .2, .8, 1, .2, 1, .5, .2, 1, .2, .8, 1, .2, 1, .6, .9]))
def gtr_fuzz():
    x = motor.corte(base_gtr(), 180, 'high', 2); y = resample_poly(x, 4, 1, axis=1); y = np.sign(y) * (1 - np.exp(-45 * np.abs(y))); y = motor.corte(resample_poly(y, 1, 4, axis=1), [160, 6200], 'band', 2)
    P['guitarra_dist'] = ancho(compuerta(y, [.1, .1, 1, .8, .1, .1, 1, .3, .1, .1, 1, .8, .1, .7, 1, .3]))
def gtr_crujiente(): P['guitarra_dist'] = ancho(compuerta(distorsion(base_gtr(), 5), [1, .5, .8, 1, .5, 1, .7, .5, 1, .5, .8, 1, .5, 1, .8, .9]), .009)

# ---------- arpegio, sinte y colchon ----------
def arp(son, notas, saltos=lambda b, s: 0):
    c = {}
    for b in range(24, 176):
        for s in range(16):
            m = notas[(s + 5 * (b % 2)) % len(notas)]
            if m is None: continue
            m += saltos(b, s)
            if m not in c: c[m] = son(nota(m))
            poner('arpegio', c[m], b, s, (.9, .55, .75, .6)[s % 4])
def arp_calido():
    n = int(3 * ST); arp(lambda f: filtro(supersaw(f, n, 5, 12, .8), 400 + 3800 * np.exp(-T_(n) / .06), 1.1) * env(n, .002, .14, 0, .05), ARP)
def arp_campana():
    n = int(5 * ST); arp(lambda f: np.stack([fm(f * 2 * 2 ** (d / 1200), n, 1.41, 2.4, .18) for d in (-5, 5)]) * env(n, .001, .16, 0, .1), [69, None, None, 76, None, None, 74, None, 69, None, 67, None, None, 74, None, None])
def arp_acido():
    n = int(1.6 * ST); arp(lambda f: np.tanh(2 * filtro(saw(f / 2, n), 300 + 5200 * np.exp(-T_(n) / .035), 8)) * env(n, .001, .09, .1, .02) * np.ones((2, 1)), ARP, lambda b, s: -12 if s % 8 == 0 else 0)
def mel(son):
    for e in (72, 80, 96, 136, 160):
        for cc, s, l, m in MEL: n = int((l + .8) * ST); poner('sinte', son(nota(m), n), e + cc, s)
def sinte_sierra(): mel(lambda f, n: filtro(supersaw(f, n, 7, 16), 1200 + 3500 * np.exp(-T_(n) / .4), .9) * env(n, .01, .5, .7, .12))
def sinte_coro():
    def son(f, n):
        x = supersaw(f, n, 7, 18); y = sum(motor.corte(x, [c * .88, c * 1.12], 'band', 1) * g for c, g in ((650, 1), (1080, .8), (2650, .5), (3400, .25))); return y * env(n, .09, 9, 1, .15)
    mel(son)
def sinte_grave(): mel(lambda f, n: np.tanh(2 * filtro(supersaw(f / 2, n, 5, 14, .7), 700 + 2600 * np.exp(-T_(n) / .25), 2)) * env(n, .006, .6, .7, .1))
def colchon_cuerdas():
    for b in range(24, 176):
        n = int(1.35 * B); t = T_(n); x = 0
        for m in ACORDE[arm[b]]: v = 1 + .003 * np.sin(2 * np.pi * (5 + rng.random()) * t + rng.random() * 6); f = nota(m) * v; x = x + sum(np.sin(2 * np.pi * h * np.cumsum(f) / SR + rng.random() * 6) / h ** 1.25 for h in range(1, 9)) * np.array([[.5 + .5 * rng.random()], [.5 + .5 * rng.random()]])
        poner('colchon', x * env(n, .35, 9, 1, .65), b)

# ---------- golpes antes del drop ----------
def siete(son, boom):
    for i in range(7): poner('golpes', son(i) * (.5 + .08 * i), 71, i * 2)
    for b in (72, 136): poner('golpes', boom, b)
def golpes_madera():
    w = muestra('elec_wood'); siete(lambda i: np.tanh(3 * w) , kick(40, 110, .05, .8, 1.3, .4, 2.5, 1.5))
def golpes_metal():
    n = int(.7 * SR); siete(lambda i: np.stack([fm(hz(38 + d), n, 2.76, 5, .09) for d in (0, .1)]) * env(n, .001, .14, 0, .1) + .8 * kick(60, 120, .03, .16, 1.6, .5, 2, .7), kick(40, 110, .05, .8, 1.3, .4, 2.5, 1.5) + .4 * np.stack([fm(hz(38 + d), int(1.5 * SR), 2.76, 6, .5) for d in (0, .1)]) * env(int(1.5 * SR), .001, .5, 0, .3))

# ---------- sonidos que no estan en el tema y se pueden sumar ----------
OCUPA2 = [b for b in KICK if 32 <= b < 168]
def acorde_corto(largo, corte0, brillo, pasos, oct_=0):
    c = {}
    for b in OCUPA2:
        r = arm[b] if b in LUGAR_VOZ else 'Dm'
        for s, g in pasos[b % len(pasos)]:
            if (r, s) not in c: n = int(largo * ST); c[r, s] = filtro(sum(supersaw(nota(m + oct_), n, 5, 14) for m in ACORDE[r]), corte0 + brillo * np.exp(-T_(n) / .07), 1.6) * env(n, .002, .16, .15, .08)
            poner(CUAL, c[r, s], b, s, g)
def stab_dub(): acorde_corto(3, 350, 2200, [[(3, 1), (10, .7)], [(3, 1), (14, .6)]])
def stab_noche(): acorde_corto(6, 500, 4500, [[(0, .9), (3, .7), (6, 1), (12, .8)], [(2, 1), (8, .8)]], 0)
def lead(notas, son):
    for b in OCUPA2:
        if b in LUGAR_VOZ: continue
        for s, l, m in notas[b % len(notas)]: poner('lead', son(nota(m), int((l + .7) * ST)), b, s)
def lead_afterlife():
    def son(f, n): t = T_(n); return np.tanh(1.5 * filtro(supersaw(f, n, 7, 13) + .5 * supersaw(f / 2, n, 3, 8), 900 + 5200 * np.exp(-t / .16), 2.2)) * env(n, .003, .3, .35, .08)
    lead([[(0, 3, 62), (3, 3, 69), (6, 2, 65), (8, 3, 62), (11, 3, 72), (14, 2, 69)], [(0, 3, 62), (3, 3, 69), (6, 2, 65), (8, 3, 60), (11, 5, 67)]], son)
def lead_hipnotico():
    def son(f, n): t = T_(n); return filtro(np.stack([saw(f * 1.004, n), saw(f / 1.004, n)]) + .4 * np.stack([fm(f, n, 1.5, 2, .2)] * 2), 500 + 3800 * np.exp(-t / .09), 4) * env(n, .002, .12, .2, .04)
    lead([[(s, 1, m) for s, m in ((0, 62), (2, 62), (3, 74), (5, 62), (6, 62), (8, 65), (10, 62), (11, 74), (13, 62), (14, 60))]], son)
def coro_etereo():
    for b in range(24, 176, 1):
        n = int(1.4 * B); x = sum(supersaw(nota(m), n, 7, 20) for m in ACORDE[arm[b]][1:4]); y = sum(motor.corte(x, [c * .85, c * 1.15], 'band', 1) * g for c, g in ((700, 1), (1150, .7), (2800, .35)))
        poner('coro', y * env(n, .5, 9, 1, .7), b)
def sub_grave():
    for b in range(56, 176):
        n = int(1.02 * B); f = nota(BAJO[arm[b]]); poner('sub', np.tanh(1.3 * np.sin(2 * np.pi * f * T_(n))) * env(n, .03, 9, 1, .05), b)
CUAL = 'stab'; VOL.update(stab=-22, lead=-20, coro=-24, sub=-20); MONO.add('sub')
RITMO = dict(golpes=[('madera', 'Madera', golpes_madera), ('metal', 'Metal', golpes_metal)],
             kick=[('profundo', 'Profundo', kick_profundo), ('seco', 'Seco', kick_seco), ('retumbe', 'Con retumbe', kick_retumbe), ('roto', 'Distorsionado', kick_roto)],
             palmas=[('909', 'Clap 909', palmas_909), ('caja', 'Caja seca', palmas_caja), ('grandes', 'Grandes', palmas_grandes), ('chasquido', 'Chasquido', palmas_chasquido)],
             percus=[('minima', 'Mínima', percus_minima)],
             platillos=[('909', '909 brillante', platillos_909), ('cerrados', 'Cerrados', platillos_cerrados), ('oscuros', 'Oscuros', platillos_oscuros)],
             loop=[('banda', 'Batería de la banda', loop_banda)])
TONAL = dict(percus=[('techno', 'Techno', percus_techno), ('indie', 'Indie', percus_indie)], stab=[('dub', 'Dub', stab_dub), ('noche', 'Nocturno', stab_noche)], lead=[('afterlife', 'Afterlife', lead_afterlife), ('hipnotico', 'Hipnótico', lead_hipnotico)],
             coro=[('etereo', 'Etéreo', coro_etereo)], sub=[('grave', 'Grave', sub_grave)],
             bajo=[('redondo', 'Redondo', bajo_redondo), ('acido', 'Ácido', bajo_acido), ('reese', 'Reese ancho', bajo_reese), ('galope', 'Galope', bajo_galope), ('octavas', 'Octavas indie', bajo_octavas)],
             guitarra_dist=[('muro', 'Muro (sin cortar)', gtr_muro), ('octava', 'Octava abajo', gtr_octava), ('fuzz', 'Fuzz a contratiempo', gtr_fuzz), ('crujiente', 'Crujiente', gtr_crujiente)],
             arpegio=[('calido', 'Pluck cálido', arp_calido), ('campana', 'Campanas', arp_campana), ('acido', 'Ácido', arp_acido)],
             sinte=[('sierra', 'Sierra ancha', sinte_sierra), ('coro', 'Coro', sinte_coro), ('grave', 'Grave', sinte_grave)],
             colchon=[('cuerdas', 'Cuerdas', colchon_cuerdas)])

MG = int(.06 * SR); aud = salida / 'mesa' / 'audio'; tmp = salida / f'tmp{TONO}'; tmp.mkdir(exist_ok=True)
def sacar(k, v, nombre, tono):
    x = P.pop(k); P.clear(); assert np.isfinite(x).all(); x = nivelar(x, VOL[k]); x = domar(x) if k in PICAN else x; pico = np.abs(x).max(); x = x / pico * .89
    d = dict(n=nombre, gan=round(20 * np.log10(pico / .89), 2)); m = np.abs(x).max(0)
    if TONO == 0: d['picos'] = ''.join(chr(48 + int(min(61, m[int(i * ST):int((i + 1) * ST)].max() / .89 * 61))) for i in range(BARS * 16))
    def bloque(b):
        i, j = int(round(b * B)) - MG, int(round((b + 4) * B)) + MG; y = np.zeros((2, j - i)); s = max(i, 0); z = x[:, s:min(j, N)]; y[:, s - i:s - i + z.shape[1]] = z
        if np.abs(y).max() < 1e-4: return b''
        w = tmp / f'{k}_{v}_{b}.wav'; sf.write(w, y.mean(0) if k in MONO else y.T, SR, subtype='PCM_24')
        r = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(w), '-c:a', 'libmp3lame', '-b:a', f'{KB.get(k, 128)}k', '-map_metadata', '-1', '-id3v2_version', '0', '-f', 'mp3', '-'], capture_output=True, check=True).stdout; w.unlink(); return r
    buf, idx = b'', []
    for b in range(0, BARS, 4): r = bloque(b); idx.append([len(buf), len(r)] if r else 0); buf += r
    d['idx'] = idx; (aud / f'x-{k}-{v}{"" if tono is None else f"_{tono}"}.mp3').write_bytes(buf); info.setdefault(k, {})[v] = d; print(TONO, k, v, len(buf) >> 10, 'KB', flush=True)
f_info = salida / f'variantes_{TONO}.json'; info = json.loads(f_info.read_text()) if SOLO and f_info.exists() else {}
if TONO == 0:
    for k, L in RITMO.items():
        if SOLO and k not in SOLO: continue
        for v, nombre, f in L: f(); sacar(k, v, nombre, None)
for k, L in TONAL.items():
    if SOLO and k not in SOLO: continue
    for v, nombre, f in L: f(); sacar(k, v, nombre, TONO)
f_info.write_text(json.dumps(info))
