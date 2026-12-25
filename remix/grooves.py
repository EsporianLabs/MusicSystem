"""Sonidos y grooves para las versiones alternativas, y las notas sueltas para tocar con el teclado.
Se corre despues de variantes.py y quiebre.py.

    python remix/grooves.py "CANCION.mp3" "CARPETA" TONO [pista/variante,...]   (un tono por vez; con 0 salen tambien el ritmo y los pads)
    python remix/grooves.py unir "CARPETA"                                      (compacta lo nuevo y lo suma al indice de la mesa)
    python remix/grooves.py achicar "CARPETA"                                   (guarda una sola vez los bloques repetidos de las pistas originales)"""
import sys, json, subprocess
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
AQUI = Path(__file__).parent; VAR = (AQUI / 'variantes.py').read_text()
exec(VAR[VAR.index('def _compacto'):VAR.index("if sys.argv[1] == 'compactar':")])
RUIDO = ('kick', 'palmas', 'percus', 'platillos', 'loop'); LARGO = ('sinte', 'lead', 'coro', 'colchon')
clase = lambda k: 'ruido' if k in RUIDO else 'largo' if k in LARGO else 'nota'

if sys.argv[1] == 'unir':
    base = Path(sys.argv[2]); f = base / 'mesa' / 'pistas.json'; I = json.loads(f.read_text()); aud = f.parent / I['carpeta']; nue = base / 'grooves'
    D = {t: json.loads((base / f'grooves_{t}.json').read_text()) for t in I['tonos']}; T = []
    for k, V in D[0].items():
        for v, d in V.items():
            for t in (I['tonos'] if v in D[I['tonos'][1]].get(k, {}) else [None]): T.append((k, v, t, D[t or 0][k][v]))
    def ruta(k, v, t): return f'x-{k}-{v}{"" if t is None else f"_{t}"}.mp3'
    for k, v, t, d in T: (aud / ruta(k, v, t)).write_bytes((nue / ruta(k, v, t)).read_bytes())
    with ProcessPoolExecutor(4) as ex: R = list(ex.map(_compacto, [(str(aud / ruta(k, v, t)), d['idx'], clase(k), [(None if d.get('cl') is None else (tuple(d['cl'][i]) if isinstance(d['cl'][i], list) else d['cl'][i])) for i in range(len(d['idx']))]) for k, v, t, d in T]))
    for (k, v, t, d), (o, a, b, n) in zip(T, R):
        x = I['variantes'].setdefault(k, {}).setdefault(v, {}); x['n'] = d['n']
        if t in (None, 0): x['picos'] = d['picos']; x.update({'golpes': d['golpes']} if 'golpes' in d else {}); print(k, v, a >> 10, '->', b >> 10, 'KB', n)
        if t is None: x.update(gan=d['gan'], idx=o)
        else: g, i = x.get('gan'), x.get('idx'); x['gan'] = {**(g if isinstance(g, dict) else {}), str(t): d['gan']}; x['idx'] = {**(i if isinstance(i, dict) else {}), str(t): o}
    I['pads'] = json.loads((base / 'pads_0.json').read_text())
    for t in I['tonos']:
        for b, d in json.loads((base / f'pads_{t}.json').read_text()).items():
            if isinstance(I['pads'][b]['idx'], dict): I['pads'][b]['idx'][str(t)] = d['idx'][str(t)]
    for x in nue.glob('p-*.mp3'): (aud / x.name).write_bytes(x.read_bytes())
    f.write_text(json.dumps(I, separators=(',', ':'), ensure_ascii=False)); sys.exit()

if sys.argv[1] == 'achicar':
    import tempfile
    base = Path(sys.argv[2]); f = base / 'mesa' / 'pistas.json'; I = json.loads(f.read_text()); aud = f.parent / I['carpeta']; tmp = Path(tempfile.mkdtemp(dir=base)); T = []
    d_ = {}; fu = (AQUI / 'delectrico.py').read_text(); exec(fu[fu.index('LUZ, ESTR, OSC'):fu.index('assert len(arm)')], d_); arm = d_['arm']
    for g, L in I['bloques'].items():
        dat = [(aud / f'{g}-{a:02d}.mp3').read_bytes() for a in range(-(-len(L) // 4))]
        for k in I['gan'][g]:
            if k in ('voz', 'efectos', 'piano'): continue
            buf, idx = b'', []
            for i, e in enumerate(L):
                q = e.get(k); idx.append([len(buf), q[1]] if q else 0); buf += dat[i // 4][q[0]:q[0] + q[1]] if q else b''
            r = tmp / f'{g}_{k}.mp3'; r.write_bytes(buf)
            cl = [(tuple(arm[b - 1:b + 4]), b == 24, b + 4 >= 176) if k == 'colchon' and 24 <= b < 176 else None for b in range(0, 184, 4)]
            T.append((g, k, str(r), idx, 'nota' if k.startswith('guitarra') or k == 'cortes' else clase(k), cl))
    with ProcessPoolExecutor(4) as ex: R = list(ex.map(_compacto, [t[2:] for t in T]))
    uso = {}                                                        # (grupo, pista, bloque) -> bloque donde quedo guardado
    for (g, k, _, idx, *_), (o, *_) in zip(T, R):
        prim = {}
        for i, q in enumerate(o):
            if q: uso[g, k, i] = prim.setdefault(q[0], i)
    antes = sum(x.stat().st_size for x in aud.iterdir())
    for g, L in I['bloques'].items():
        dat = [(aud / f'{g}-{a:02d}.mp3').read_bytes() for a in range(-(-len(L) // 4))]; buf = [b''] * len(dat); nuevo = [{} for _ in L]
        for i, e in enumerate(L):
            for k, q in e.items():
                j = uso.get((g, k, i), i)
                if j == i: a = i // 4; nuevo[i][k] = [len(buf[a]), q[1], a]; buf[a] += dat[a][q[0]:q[0] + q[1]]
                else: nuevo[i][k] = nuevo[j][k]
        I['bloques'][g] = nuevo
        for a, b in enumerate(buf): (aud / f'{g}-{a:02d}.mp3').write_bytes(b)
    f.write_text(json.dumps(I, separators=(',', ':'), ensure_ascii=False)); print(antes >> 20, '->', sum(x.stat().st_size for x in aud.iterdir()) >> 20, 'MB'); sys.exit()

QUE = sys.argv[4].split(',') if len(sys.argv) > 4 else None; sys.argv = sys.argv[:4]
exec(compile(VAR[VAR.index('AQUI = Path(__file__).parent; sys.path'):VAR.index('RITMO = dict(')], 'variantes', 'exec'))
Q_ = (AQUI / 'quiebre.py').read_text(); exec(compile(Q_[Q_.index('def tambor('):Q_.index('def tribu()')], 'quiebre', 'exec'))
import motor; rng = motor.rng = np.random.default_rng(91 + TONO)
GOLPES = {}
def patron(k, x, pasos, bars=None, **kw):
    """pasos: por compas de la vuelta, lista de (paso, fuerza)."""
    for b in bars or KICK:
        for s, g in pasos[b % len(pasos)]: poner(k, x, b, s, g * hum(.05) if k != 'kick' else g)
def aire(x, t60, cuanto):                                           # el golpe seco adelante y una sala atras
    n = int(t60 * SR) + x.shape[-1]; y = np.zeros((2, n)); y[:, :x.shape[-1]] = np.atleast_2d(x); return y + cuanto * corte(reverb(y, t60), 250, 'high', 2) * 3

# ---------- bombos ----------
def kick_quebrado():
    """Bombo partido: deja de ser uno por tiempo. Todo lo demas baila en los huecos."""
    x = kick(47, 150, .03, .26, 2, .5, 2.2, .5); P2 = [[(0, 1), (10, .95)], [(0, 1), (7, .8), (10, .95)], [(0, 1), (10, .95), (15, .6)], [(0, 1), (3, .75), (10, .95)]]; patron('kick', x, P2)
    GOLPES['quebrado'] = [b * 4 + s / 4 for b in KICK for s, g in P2[b % 4] if g > .7]
def kick_galopado():
    x = kick(52, 150, .024, .17, 1.8, .7, 2.3, .34); todos('kick', x)
    for b in KICK:
        for s, g in ((7, .32), (15, .4)) if b % 2 else ((15, .34),): poner('kick', corte(x, 900, 'low', 2), b, s, g)
def kick_martillo():
    """Industrial: bombo saturado y una cola grave que no para."""
    x = np.tanh(3.2 * kick(46, 200, .03, .3, 2, .8, 2.6, .5)); x = x + .2 * np.tanh(5 * corte(x, 700, 'high', 2)); todos('kick', corte(x, 8000, 'low', 2))
    n = int(3.95 * ST); t = T_(n); r = corte(np.tanh(4 * np.sin(2 * np.pi * 43 * t) + 1.5 * corte(rng.standard_normal(n), 160, 'low')), 110, 'low') * np.clip((t - .1) / .12, 0, 1) * env(n, .001, 9, 1, .03)
    for g in golpes: poner('kick', r, 0, g * 4, .5)
# ---------- cajas y palmas ----------
def palmas_quebrada():
    c = junta(1.2, (tambor('caja_fff', -2, 1), 1, 0, 0), (tambor('cuerda_caja', 1, 1.2), .5, 0, 0), (palmas() / 2, .5, 0, 0)); c = np.tanh(2 * aire(c, .5, .12)); f = tambor('caja_mp', 0, .3)
    patron('palmas', c, [[(4, 1), (12, 1)]], [b for b in KICK if b >= 16]); patron('palmas', f, [[(7, .28), (9, .35), (15, .25)], [(2, .22), (9, .35), (11, .25), (14, .35)]], [b for b in KICK if b >= 16])
def palmas_mitad():
    x = np.zeros((2, int(1.8 * SR))); y = palmas(); x[:, :y.shape[1]] = y; x += .5 * junta(1.8, (tambor('tom_ff', -7, 1.8), 1, 0, 0)); x = np.tanh(1.5 * (x + 1.6 * corte(reverb(x, 1.8), 300, 'high', 2)))
    patron('palmas', x, [[(8, 1)]], [b for b in KICK if b >= 16])
# ---------- platillos ----------
def platillos_disco():
    oh, ch = platillo(.32, .12, 1.05), platillo(.06, .02, 1.1)
    for b in KICK:
        for q in range(4): poner('platillos', oh, b, q * 4 + 2, .95 * (1 if b >= 8 else .6))
        for s in range(16): poner('platillos', ch, b, s, (.5, .22, 0, .42)[s % 4] * hum(.1))
def platillos_ride():
    r, c = corte(platillo(.9, .3, .62), 11000, 'low', 2), corte(platillo(.05, .012, .8), 9000, 'low', 2)
    for b in KICK:
        for s in range(0, 16, 2): poner('platillos', r, b, s, (.75 if s % 4 == 2 else .4) * hum(.06))
        for s in range(16): poner('platillos', c, b, s, (.2, .3, .15, .35)[s % 4] * hum(.12))
# ---------- percusion ----------
def percus_tribu():
    """Tambores grandes que se contestan: la vuelta dura dos compases y nunca cae toda en el bombo."""
    g, m, a, r1, r2, sh = (sala(junta(1.6, (tambor(f, st, 1.6), 1, 0, 0)), .9, .3, 1.8) for f, st in (('tom_ff', -9), ('tom_ff2', -4), ('tom_alto', -3), ('marco', -2), ('marco2', 3), ('marco', 9)))
    V = [(2, g, .55, -.2), (3, g, .8, -.2), (6, m, .7, .35), (7, r1, .45, .5), (10, m, .55, .35), (11, g, .85, -.2), (14, a, .6, -.5), (15, r2, .45, .5),
         (18, m, .5, .35), (19, g, .8, -.2), (21, a, .4, -.5), (22, a, .65, -.5), (25, r1, .5, .5), (26, m, .7, .35), (27, g, .85, -.2), (29, a, .45, -.5), (30, m, .75, .35), (31, m, .6, .35)]
    for b in KICK:
        for s, x, v, p in V:
            if s // 16 == b % 2 and (b >= 16 or s % 4 == 3): poner('percus', pan(x, p), b, s % 16, v * hum(.08))
        for s in range(16): poner('percus', pan(sh, .3), b, s, (0, .1, .18, .12)[s % 4] * hum())
def percus_quiebres():
    """El break clasico rearmado con una caja real: notas fantasma, pandereta y un aro que contesta."""
    f, m, sh, rm, h = tambor('caja_mp', 2, .35), tambor('caja_f', 1, .5), shaker(), rim(), corte(platillo(.09, .03, .9), 10000, 'low', 2)
    for b in KICK:
        for s in range(0, 16, 2): poner('percus', h, b, s, (.55 if s % 4 == 0 else .8) * hum(.1))
        for s in (1, 5, 11, 13): poner('percus', sh, b, s, .4 * hum())
        if b >= 16:
            for s, v in (((3, .3), (7, .5), (9, .55), (14, .4)), ((1, .25), (6, .45), (9, .5), (11, .4), (15, .55)))[b % 2]: poner('percus', pan(f, .2), b, s, v * hum(.1))
            for s in ((5, 14), (2, 13))[b % 2]: poner('percus', pan(rm, -.5), b, s, .35)
        if b in CORTA or b % 8 == 7:
            for j, s in enumerate((10, 11, 13, 14, 15)): poner('percus', m, b, s, .5 + .1 * j)
def percus_fabrica():
    """Metal y aire: pocos golpes, frios, con una sala enorme."""
    me, me2, c = (sala(junta(2.5, (tambor('metal', st, 1.5), 1, 0, 0)), 2.6, .7, 2) for st in (-7, -12, 2)); tic = shaker(); g = sala(junta(1.6, (tambor('tom_ff', -12, 1.6), 1, 0, 0)), 1.2, .4, 2.5)
    for b in KICK:
        for s in range(16): poner('percus', tic, b, s, (.05, .22, .1, .3)[s % 4] * hum(.12))
        if b >= 8:
            for s, x, v, p in (((3, g, .8, 0), (6, me, .4, .5), (11, g, .7, 0), (14, c, .22, -.6)), ((3, g, .8, 0), (7, me2, .45, -.5), (10, me, .3, .5), (11, g, .7, 0), (15, g, .5, 0)))[b % 2]: poner('percus', pan(x, p), b, s, v * hum(.06))
# ---------- bajos ----------
def bajo_dedo():
    """Bajo electrico de banda: sincopado, con octavas y quintas. El motor del indie dance."""
    def son(f, n, a):
        t = T_(n); x = saw(f, n) * .55 + .35 * saw(f * 2, n, .2) * np.exp(-t / .09); x = filtro(np.tanh(1.5 * x), 170 + 1900 * a * np.exp(-t / .055), 1.1)[0]
        d = motor.corte(rng.standard_normal(n), [700, 2600], 'band', 2) * np.exp(-t / .006) * .25; return np.tanh(1.9 * (x + .75 * np.sin(2 * np.pi * f * t) + d)) * env(n, .002, .25, .55, .02) * (.6 + .4 * a)
    A = {0: (0, 2, .9), 3: (0, 1, .7), 5: (12, 1, 1), 6: (0, 1, .7), 8: (0, 2, .9), 11: (7, 1, .8), 13: (12, 1, 1), 14: (7, 1, .8)}; Z = {0: (0, 2, .9), 3: (0, 1, .7), 6: (12, 1, 1), 7: (0, 1, .6), 10: (0, 2, .95), 12: (7, 1, .8), 13: (0, 1, .7), 14: (12, 2, 1)}
    linea('bajo', lambda b, s: (Z if b % 2 else A).get(s), son, False)
def bajo_pulso():
    """Notas largas entre bombo y bombo, con el filtro que respira: el bajo emotivo de Afterlife."""
    def son(f, n, a):
        t = T_(n); x = sum(saw(f * 2 ** (c / 1200), n, rng.random()) for c in (-9, 0, 8)) / 2.4; x = filtro(x, 190 + 1100 * a * np.sin(np.pi * np.minimum(t * SR / n, 1) ** .6), 1.9)[0]
        return np.tanh(1.8 * (.8 * x + .8 * np.sin(2 * np.pi * f * t))) * env(n, .012, 9, 1, .05) * a
    linea('bajo', lambda b, s: {2: (0, 4, 1), 7: (0, 1, .7), 10: (0, 3, 1), 14: (12 if b % 2 else 7, 2, .85)}.get(s), son, False)
def bajo_trenza():
    """Tres contra cuatro: la secuencia se cruza con el bombo y nunca cae igual. Hipnotico."""
    def son(f, n, a): t = T_(n); x = filtro(np.tanh(1.6 * saw(f, n)), 140 + 1500 * a ** 2 * np.exp(-t / .05), 4)[0]; return np.tanh(2 * (.75 * x + .8 * np.sin(2 * np.pi * f * t))) * env(n, .002, .12, .5, .012) * (.55 + .45 * a)
    linea('bajo', lambda b, s: None if s % 4 == 0 else ((0, 1, .6), (12, 1, 1), (7, 1, .75))[(s + 16 * (b % 4)) % 3], son, False)
def bajo_sotano():
    """Saturado y con el medio tono de arriba (re y mi bemol): la nota que incomoda."""
    def son(f, n, a):
        t = T_(n); x = np.sign(np.sin(2 * np.pi * f * t)) * .4 + saw(f * 1.006, n) * .6; x = filtro(np.tanh(3 * x), 150 + 2100 * a ** 2 * np.exp(-t / .06), 5)[0]; return np.tanh(3.2 * x + 1.1 * np.sin(2 * np.pi * f * t)) * env(n, .001, .14, .6, .012) * (.6 + .4 * a)
    linea('bajo', lambda b, s: None if s % 4 == 0 or s == 9 else ((1 if s in (14, 15) and b % 2 and b not in LUGAR_VOZ else 12 if s == 6 else 0), 1, (0, .6, 1, .8)[s % 4]), son, False)
# ---------- melodias y acordes ----------
HIMNO = [(0, 6, 74), (6, 6, 69), (12, 4, 76), (16, 6, 77), (22, 6, 72), (28, 4, 74), (32, 6, 76), (38, 6, 67), (44, 4, 72), (48, 16, 74), (64, 6, 81), (70, 6, 74), (76, 4, 76), (80, 6, 77), (86, 6, 81), (92, 4, 79), (96, 6, 76), (102, 6, 79), (108, 4, 74), (112, 15, 74)]
def cantar(notas, largo, voz_, glide=.045):
    """Una linea ligada: cada nota se desliza hasta la siguiente en vez de saltar."""
    n = int(largo * B); m = np.zeros(n); g = np.zeros(n)
    for s, l, k in notas: i, j = int(s * ST), min(n, int((s + l) * ST)); m[i:] = k; e = np.ones(j - i); e[:200] = np.linspace(.4, 1, 200); q = min(1400, (j - i) // 3); e[-q:] = np.linspace(1, .25, q); g[i:j] = e
    c = np.exp(-1 / (glide * SR)); from scipy.signal import lfilter; m = lfilter([1 - c], [1, -c], m, zi=[m[0] * c])[0]; return voz_(440 * 2 ** ((m + TR + .05 - 69) / 12), g)
def sierra_f(f, fase=0): return 2 * ((fase + np.cumsum(f) / SR) % 1) - 1
def en_drops(k, x, largo):
    for b in OCUPA2:
        if b % largo == 0 and not any(c in LUGAR_VOZ or c not in KICK for c in range(b, b + largo)): poner(k, x, b)
def lead_himno():
    def v(f, g):
        t = T_(len(f)); f = f * (1 + .003 * np.sin(2 * np.pi * 5.2 * t)); y = np.stack([sum(sierra_f(f * 2 ** ((c + d) / 1200), rng.random()) for c in (-14, -5, 4, 12)) + .8 * sierra_f(f / 2 * 2 ** (d / 1200), rng.random()) for d in (-3, 3)]) / 4
        return filtro(np.tanh(1.3 * y), 700 + 4800 * g, 1.2) * g
    en_drops('lead', cantar(HIMNO, 8, v), 8)
def lead_lamento():
    """Sirena oscura: se desliza un medio tono y vuelve."""
    def v(f, g): t = T_(len(f)); y = np.stack([np.sin(2 * np.pi * np.cumsum(f * (1 + .006 * np.sin(2 * np.pi * 4.3 * t))) / SR + 2.6 * np.sin(2 * np.pi * np.cumsum(f * r) / SR)) for r in (.501, .499)]); return np.tanh(1.5 * filtro(y, 2600, 1)) * g
    en_drops('lead', cantar([(0, 14, 62), (14, 10, 63), (24, 8, 62), (32, 12, 69), (44, 8, 68), (52, 12, 62)], 4, v, .13), 4)
def arpegio_trenza():
    n = int(2.4 * ST); c = {}
    for b in range(24, 176):
        for s in range(16):
            j = s + 16 * (b % 4); m = (62, 69, 65)[j % 3] + (12 if j % 12 == 7 else 0)
            if m not in c: c[m] = filtro(np.tanh(1.4 * supersaw(nota(m), n, 3, 7, .7)), 350 + 4200 * np.exp(-T_(n) / .05), 3) * env(n, .001, .1, 0, .04)
            poner('arpegio', c[m], b, s, (1, .6, .75)[j % 3])
def arpegio_gotas():
    """Pocas notas, vidriosas y con mucho aire."""
    n = int(9 * ST); c = {}
    for b in range(24, 176):
        for s, m in ((3, 81), (10, 77)) if b % 2 else ((6, 74), (14, 76)):
            if m not in c: t = T_(n); f = nota(m); c[m] = np.stack([np.sin(2 * np.pi * f * d * t + 1.8 * np.exp(-t / .12) * np.sin(2 * np.pi * f * 2.76 * t)) for d in (.998, 1.002)]) * env(n, .003, .28, 0, .2)
            poner('arpegio', c[m], b, s)
def colchon_pedal():
    """Una sola nota que no se mueve, con el filtro que sube y baja. Oscuro y quieto."""
    n = int(4.5 * B); t = T_(n); r = np.sin(np.pi * np.minimum(t / (4 * B / SR), 1))
    x = sum(supersaw(nota(m), n, 5, 18) * g for m, g in ((38, 1), (45, .7), (50, .8), (53, .35), (57, .4))); x = filtro(np.tanh(.8 * x), 260 + 800 * r ** 2, 1.5) * env(n, .5 * B / SR, 9, 1, .5 * B / SR)
    for b in range(24, 176, 4): poner('colchon', x, b)
def coro_monjes():
    n = int(4.4 * B); t = T_(n)
    def voz_(m):
        f = nota(m) * (1 + .004 * np.sin(2 * np.pi * (4.6 + rng.random()) * t + 6 * rng.random())); y = np.stack([sum(sierra_f(f * 2 ** (c / 1200), rng.random()) for c in (-8, 3, 9)) for _ in (0, 1)]); return sum(motor.corte(y, [q * .87, q * 1.14], 'band', 1) * g for q, g in ((420, 1), (760, .6), (2500, .12)))
    A, Z = (sum(voz_(m) for m in L) * env(n, .6, 9, 1, .4 * B / SR) for L in ((50, 57, 62, 65), (50, 57, 60, 64)))
    for b in range(24, 176, 4): poner('coro', A if b % 8 == 0 else Z, b)
# ---------- guitarra y voz ----------
def riff_entero(extra):
    g = cargar(separar('htdemucs_6s') / 'guitar.wav', TONO + extra); p = lambda *a, **k: pegar('guitarra', g, *a, **k)
    for b in [*range(8, 32, 4), 56, 72, 76, 80, 84, 96, 100, 136, 140, 160, 164, 168, 172]: p(4, 4, b)
    p(12, 16, 32); p(20, 8, 48); p(8, 3, 60); p(7, 1, 63); p(39, 5.5, 64); p(4, 2, 70, fin=1); p(59, 8, 88); p(59, 16, 144)
def guitarra_octava():
    riff_entero(-12); x = fx(P['guitarra'], HighpassFilter(60), Compressor(-24, 3.5, 10, 140), PeakFilter(900, 3, .8)); P['guitarra'] = .8 * x + .5 * distorsion(x / np.abs(x).max(), 6) * np.abs(x).max()
def guitarra_tijera():
    """El riff picado en semicorcheas y tapado, como con la palma apoyada en las cuerdas."""
    riff_entero(0); x = fx(P['guitarra'], HighpassFilter(180), Compressor(-26, 4, 5, 90)); n = int(ST); e = np.exp(-T_(n) / .045) * np.minimum(T_(n) / .002, 1); G = np.zeros(N)
    for i in range(BARS * 16): a = int(round(i * ST)); G[a:a + n] = np.maximum(e * (1, .35, .8, .6, .9, .3, 1, .5, .8, .35, 1, .6, .4, 1, .5, .8)[i % 16], .02)[:max(0, N - a)]
    P['guitarra'] = filtro(x * G, 3800, 1.4)
def voz_sombra(): voces(cargar(separar('htdemucs_ft') / 'vocals.wav', TONO - 12)); x = P['voz']; P.clear(); P['voz'] = fx(x, HighpassFilter(70), LowpassFilter(5200), Compressor(-24, 4, 4, 120))
def cortes_ritmico():
    v = cargar(separar('htdemucs_ft') / 'vocals.wav', TONO)
    for b in DROP + list(range(104, 112)):
        if b in LUGAR_VOZ: continue
        for s, d in (((3, 80.25), (6, 80.25), (11, 81.5)), ((2, 80.25), (3, 80.25), (10, 81.5), (13, 80.25)))[b % 2]: pegar('cortes', v, d, .11, b + s / 16, sale=1800, g=.8 + .2 * (s % 4 == 3))
    P['cortes'] = fx(P['cortes'], HighpassFilter(300), Compressor(-24, 4, 3, 80), LowpassFilter(6500))

NUEVO = dict(kick=[('quebrado', 'Quebrado (breaks)', kick_quebrado), ('galopado', 'Con galope', kick_galopado), ('martillo', 'Martillo', kick_martillo)], palmas=[('quebrada', 'Redoblante de breaks', palmas_quebrada), ('mitad', 'Gigante a la mitad', palmas_mitad)],
             platillos=[('disco', 'Disco', platillos_disco), ('ride', 'Ride', platillos_ride)], percus=[('tribu', 'Tribu', percus_tribu), ('quiebres', 'Breaks', percus_quiebres), ('fabrica', 'Fábrica', percus_fabrica)])
TONO_ = dict(bajo=[('dedo', 'Bajo de banda', bajo_dedo), ('pulso', 'Pulso largo', bajo_pulso), ('trenza', 'Tres contra cuatro', bajo_trenza), ('sotano', 'Sótano', bajo_sotano)], lead=[('himno', 'Himno', lead_himno), ('lamento', 'Sirena', lead_lamento)],
             arpegio=[('trenza', 'Tres contra cuatro', arpegio_trenza), ('gotas', 'Gotas', arpegio_gotas)], colchon=[('pedal', 'Pedal oscuro', colchon_pedal)], coro=[('monjes', 'Monjes', coro_monjes)],
             guitarra=[('octava', 'Una octava abajo', guitarra_octava), ('tijera', 'Picada', guitarra_tijera)], voz=[('sombra', 'Sombra (octava abajo)', voz_sombra)], cortes=[('ritmico', 'Rítmicos', cortes_ritmico)])
CICLO = dict(pedal=1, monjes=2, himno=2, lamento=1)                 # sonidos largos: cada cuantos bloques de 4 compases se repite la vuelta
aud = salida / 'grooves'; aud.mkdir(exist_ok=True); tmp = salida / f'tmpg{TONO}_{__import__("os").getpid()}'; tmp.mkdir(exist_ok=True); MG = int(.06 * SR)
s_ = VAR[VAR.index('def sacar('):VAR.index('f_info = salida')]; exec(s_); f_info = salida / f'grooves_{TONO}.json'; info = json.loads(f_info.read_text()) if f_info.exists() and QUE else {}
VOL.update(voz=-19, cortes=-22)
for k, L in ([*NUEVO.items()] if TONO == 0 else []) + [*TONO_.items()]:
    for v, nombre, fn in L:
        if QUE and f'{k}/{v}' not in QUE and k + '/*' not in QUE: continue
        fn(); lleno = [k in P and np.abs(P[k][:, int(b * B):int((b + 4) * B)]).max() > 1e-3 for b in range(0, BARS, 4)]; sacar(k, v, nombre, None if k in NUEVO else TONO); d = info[k][v]
        if v in GOLPES: d['golpes'] = GOLPES[v]
        if v in CICLO: d['cl'] = [[v, i % CICLO[v], i in (6, 43), lleno[i - 1] if i else False] if lleno[i] else None for i in range(BARS // 4)]
if QUE and f_info.exists():                                         # si otra corrida del mismo tono termino mientras tanto, se suma a lo suyo
    for k, V in json.loads(f_info.read_text()).items(): info[k] = {**V, **{v: d for v, d in info.get(k, {}).items() if f'{k}/{v}' in QUE or k + '/*' in QUE}}
f_info.write_text(json.dumps(info, default=bool))

# ---------- notas sueltas para tocar con el teclado ----------
if QUE and 'pads' not in QUE: sys.exit()
PADS = {}
def mp3(x, kb=112):
    w = tmp / 'p.wav'; x = np.atleast_2d(x); sf.write(w, (x / max(1, np.abs(x).max())).T, SR, subtype='PCM_24'); r = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(w), '-c:a', 'libmp3lame', '-b:a', f'{kb}k', '-map_metadata', '-1', '-id3v2_version', '0', '-f', 'mp3', '-'], capture_output=True, check=True).stdout; return r
def banco(b, nombre, L, porTono=False, **ex):
    """L: lista de (nombre, sonido). Van todos en un archivo, uno detras de otro."""
    buf, idx = b'', []
    for _, x in L: r = mp3(np.atleast_2d(x) / np.abs(x).max() * .85); idx.append([len(buf), len(r)]); buf += r
    (aud / f'p-{b}{f"_{TONO}" if porTono else ""}.mp3').write_bytes(buf); PADS[b] = dict(n=nombre, idx={str(TONO): idx} if porTono else idx, **({'s': [n for n, _ in L]} if 'raiz' not in ex else {}), **ex); print('pads', b, len(buf) >> 10, 'KB', flush=True)
v = cargar(separar('htdemucs_ft') / 'vocals.wav', TONO); gt = cargar(separar('htdemucs_6s') / 'guitar.wav', TONO)
def trozo(x, a, l): i = int(MARGEN + a * B); y = x[:, i:i + int(l * B)].copy(); y[:, :200] *= np.linspace(0, 1, 200); y[:, -2500:] *= np.linspace(1, 0, 2500); return y
en = np.sqrt(oaconvolve((v ** 2).sum(0), np.ones(2205) / 2205, mode='same').clip(0)); hay = en > .06 * en.max(); ini = [i for i in np.flatnonzero(np.diff(hay.astype(int)) == 1)]; fr = []
for i in ini:
    j = i + int(np.argmax(~hay[i + 1:])) + 1
    if .25 * B < j - i: fr.append((i - 900, min(j + 2500, i + int(1.6 * B))))
fr = json.loads((salida / 'frases.json').read_text()) if TONO else [fr[int(q)] for q in np.linspace(0, len(fr) - 1, 10)]
if not TONO: (salida / 'frases.json').write_text(json.dumps([[int(a), int(b)] for a, b in fr]))
def frase(a, b): y = v[:, max(0, a):b].copy(); y[:, :300] *= np.linspace(0, 1, 300); y[:, -2500:] *= np.linspace(1, 0, 2500); return fx(y, HighpassFilter(120), Compressor(-22, 3, 4, 90))
banco('voz', 'Frases de la voz', [(f'Frase {i + 1}', frase(a, b)) for i, (a, b) in enumerate(fr)], True)
banco('guitarra', 'Pedazos de guitarra', [(f'Riff {i + 1}', trozo(gt, 4 + i * .4 if i < 10 else 4, .4)) for i in range(10)], True)
if TONO == 0:
    TR = 0; b_ = kick(45, 95, .04, .33, 2.4, .18, 1.5, .48, 5000)
    banco('bateria', 'Batería', [('Kick profundo', b_), ('Kick club', bombo()), ('Kick seco', kick(54, 170, .02, .13, 1.6, .75, 2.4, .26)), ('Palmas', palmas()), ('Redoblante', aire(tambor('caja_fff', 0, .8), .4, .1)), ('Redoblante suave', tambor('caja_f', 0, .5)), ('Hat cerrado', platillo(.06, .018)), ('Hat abierto', platillo(.32, .12)), ('Ride', platillo(.9, .3, .62)), ('Shaker', shaker()),
        ('Tom grave', tambor('tom_ff', -7, 1.6)), ('Tom medio', tambor('tom_ff2', -2, 1.4)), ('Tom agudo', tambor('tom_alto', 0, 1.2)), ('Tambor de mano', tambor('marco', 0, 1.2)), ('Tabla', muestra('tabla_na')), ('Cencerro', muestra('drum_cowbell')), ('Aro', rim()), ('Metal', tambor('metal', -7, 1.2)), ('Platillo', muestra('drum_splash_hard')), ('Gong', tambor('gong', -3, 3.5))])
    def notas(b, nombre, ms, son, largo): banco(b, nombre, [(str(m), son(hz(m, AFIN), int(largo * SR))) for m in ms], raiz=ms)
    ALTAS = [50, 54, 58, 62, 66, 70, 74, 78, 82, 86]
    def himno_(f, n): t = T_(n); return filtro(supersaw(f, n, 7, 13) + .6 * supersaw(f / 2, n, 3, 8), 900 + 5000 * np.exp(-t / .3), 1.3) * env(n, .004, .6, .55, .25)
    def pluck_(f, n): return filtro(supersaw(f, n, 5, 12, .8), 400 + 4200 * np.exp(-T_(n) / .08), 1.1) * env(n, .002, .22, 0, .1)
    def campana_(f, n): return np.stack([fm(f * 2 ** (d / 1200), n, 1.41, 2.4, .2) for d in (-5, 5)]) * env(n, .001, .4, 0, .2)
    def piano_(f, n): t = T_(n); x = sum(np.sin(2 * np.pi * f * h * (1 + .0004 * h * h) ** .5 * t) * np.exp(-t * (1.1 + .75 * h)) / h ** 1.5 for h in range(1, 9)); return np.stack([x, np.roll(x, 12)]) * env(n, .004, 9, 1, .2)
    def cuerdas_(f, n): t = T_(n); return sum(np.sin(2 * np.pi * h * f * t + 6 * rng.random() + .02 * h * np.sin(2 * np.pi * 5.3 * t)) / h ** 1.25 for h in range(1, 9)) * np.array([[1.], [.9]]) * env(n, .09, 9, 1, .5)
    def bajo_(f, n): t = T_(n); return np.tanh(1.8 * (.7 * filtro(saw(f, n), 170 + 1500 * np.exp(-t / .07), 1.5)[0] + .8 * np.sin(2 * np.pi * f * t))) * env(n, .002, .5, .5, .1)
    def acorde_(f, n): return filtro(sum(supersaw(f * 2 ** (i / 12), n, 5, 14) for i in (0, 7, 12)), 500 + 4200 * np.exp(-T_(n) / .1), 1.5) * env(n, .002, .3, .1, .15)
    for b, nombre, ms, fn, l in (('himno', 'Lead', ALTAS, himno_, 1.8), ('pluck', 'Pluck', ALTAS, pluck_, .8), ('campana', 'Campana', ALTAS, campana_, 1.6), ('piano', 'Piano', ALTAS, piano_, 2.2), ('cuerdas', 'Cuerdas', ALTAS, cuerdas_, 2.4), ('acorde', 'Acorde corto', ALTAS, acorde_, .8), ('bajo', 'Bajo', [26, 29, 32, 35, 38, 41, 44, 47, 50, 53, 56, 59, 62], bajo_, 1)): notas(b, nombre, ms, fn, l)
(salida / f'pads_{TONO}.json').write_text(json.dumps(PADS))
