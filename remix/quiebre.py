"""Piezas sueltas para el quiebre de antes de cada drop. Se corre despues de delectrico.py.

    python remix/quiebre.py "CANCION.mp3" "CARPETA"

No arma la transicion: deja los golpes, los redobles, las subidas y la guitarra por separado, y la mesa los
dispara segun lo que se elija (que transicion, con que tambores y con que guitarra)."""
import sys, json, subprocess
from pathlib import Path
import numpy as np, soundfile as sf
AQUI = Path(__file__).parent; sys.path.insert(0, str(AQUI))
fuente = (AQUI / 'delectrico.py').read_text().split("f = salida / 'mesa' / 'pistas.json'")[0]      # reusa herramientas y mapa
sys.argv = sys.argv[:3] + ['0']; exec(compile(fuente, str(AQUI / 'delectrico.py'), 'exec'))
import motor; rng = motor.rng = np.random.default_rng(5)
T_ = lambda n: np.arange(n) / SR

# ---------- tambores ----------
def tambor(f, st=0, largo=3.0):
    """Una muestra real, arrancando justo en el golpe y afinada st semitonos (mas grave = tambor mas grande)."""
    x, sr = sf.read(AQUI / 'muestras' / f'vcsl_{f}.flac', always_2d=True); x = x.T; m = np.abs(x).max(0)
    x = x[:, max(0, int(np.argmax(m > .12 * m.max())) - 30):]; r = 2 ** (st / 12); n = min(int(x.shape[1] / r), int(largo * SR)); p = np.arange(n) * r
    y = np.stack([np.interp(p, np.arange(x.shape[1]), c) for c in x]); k = min(8000, n // 3); y[:, -k:] *= np.linspace(1, 0, k)
    return y / np.abs(y).max()
def junta(largo, *capas):
    """capas: (sonido, volumen, segundos de atraso, paneo). La primera marca el tiempo; el resto llega apenas despues, como un grupo tocando."""
    y = np.zeros((2, int(largo * SR)))
    for x, g, d, p in capas:
        x = np.atleast_2d(x); i = int(d * SR); n = min(x.shape[1], y.shape[1] - i); y[0, i:i + n] += x[0, :n] * g * (1 - max(p, 0)); y[1, i:i + n] += x[-1, :n] * g * (1 + min(p, 0))
    return y
def sala(x, t60, cuanto, empuje=1.0):
    """Empuja el golpe contra un limite suave y lo mete en una sala grande; los graves quedan secos para que no se embarren."""
    x = np.tanh(empuje * x) / np.tanh(empuje); w = corte(reverb(x, t60, pre=.018), 110, 'high', 2); y = x + cuanto * w * np.sqrt((x ** 2).sum() / (w ** 2).sum()); k = int(.5 * SR); y[:, -k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
    return y / np.abs(y).max()
def caida(f0, f1, tb, dec, largo=2.5): n = int(largo * SR); t = T_(n); return np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / tb)) / SR) * np.exp(-(t / dec) ** 1.3) * env(n, .001, 9, 1, .1)
def ruido(lo, hi, dec, largo=1.5): n = int(largo * SR); return corte(rng.standard_normal((2, n)), [lo, hi], 'band', 2) * np.exp(-T_(n) / dec) * .35

def tribu():
    s = junta(3, (tambor('bombo_mf', 1), 1, 0, 0), (tambor('tom_f', -5), .5, .003, -.5), (tambor('marco', -5), .3, .009, .5))
    m = junta(3, (tambor('bombo_f', 1), 1, 0, 0), (tambor('tom_ff', -5), .6, .002, -.5), (tambor('marco2', -5), .45, .008, .5), (tambor('gran_f', -3), .4, .011, .2))
    f = junta(3, (tambor('bombo_ff', 1), 1, 0, 0), (tambor('tom_ff', -5), .7, .001, -.6), (tambor('tom_ff2', -7), .6, .007, .6), (tambor('marco2', -4), .5, .010, .3), (tambor('gran_ff', -4), .6, .004, -.2))
    p = junta(3, (f, 1, 0, 0), (tambor('gran_ff2', -6), .7, .002, 0), (tambor('gong', -5), .28, 0, 0), (ruido(1200, 9000, .09), .5, 0, 0)); return s, m, f, p, 2.8, .55, 1.6
def taiko():
    def g(a, b, v): return junta(3, (tambor(a, -6), 1, 0, 0), (tambor(b, -9), .8, .003, .4), (tambor('marco2', -7), .4 * v, .006, -.4), (caida(120, 49, .03, .42), .75 * v, 0, 0))
    s, m, f = g('gran_f', 'tom_f', .6), g('gran_ff2', 'tom_ff2', .85), g('gran_ff', 'tom_ff', 1.1); return s, m, f, junta(3, (f, 1, 0, 0), (tambor('bombo_ff', -2), .8, .004, 0), (ruido(800, 7000, .12), .6, 0, 0)), 2.2, .4, 2.6
def oscuro():
    """Impacto de techno melodico: caida de graves, metal y mucho aire."""
    def g(v, met): return junta(3, (caida(190, 55, .028, .38), 1, 0, 0), (tambor('metal', -9), met, .001, -.2), (tambor('metal', -14), met * .8, .006, .3), (ruido(500, 5000, .05 + .05 * v), .7 * v, 0, 0), (tambor('bombo_ff', 2), .5, 0, 0))
    f = g(1.2, .5); return g(.5, .2), g(.85, .35), f, junta(3, (f, 1, 0, 0), (tambor('gong', -9), .45, 0, 0), (ruido(900, 11000, .2), .7, 0, 0)), 3.6, .8, 2.2
def cine():
    """Bombo de orquesta con bronces graves: la nota es la del tema y sube con los golpes."""
    def bronce(d, br, dec):
        n = int(d * SR); t = T_(n); x = sum(supersaw(hz(m), n, 7, 16, .8) * g for m, g in ((26, .7), (38, 1), (45, .5), (50, .45)))
        return np.tanh(1.8 * filtro(x, 160 + br * np.minimum(t / .035, 1) * np.exp(-t / dec), 1.3)) * env(n, .012, dec * 1.6, .1, .3)
    s = junta(3, (tambor('bombo_mf'), 1, 0, 0), (bronce(1.2, 900, .3), .3, 0, 0)); m = junta(3, (tambor('bombo_f'), 1, 0, 0), (bronce(1.5, 1700, .35), .42, 0, 0))
    f = junta(3, (tambor('bombo_ff'), 1, 0, 0), (tambor('gran_ff', -5), .5, .003, 0), (bronce(1.9, 2900, .45), .55, 0, 0)); p = junta(3, (f, 1, 0, 0), (tambor('gong', -4), .35, 0, 0), (bronce(2.4, 5200, .7), .5, 0, 0)); return s, m, f, p, 3.0, .5, 1.7
def seco():
    """Tambor de cuerdas y toms casi sin sala: mas club, menos pelicula."""
    s = junta(1.4, (tambor('cuerda', -2), 1, 0, 0), (tambor('tom_f', -3), .5, .002, 0)); m = junta(1.4, (tambor('cuerda', -2), 1, 0, 0), (tambor('tom_ff2', -3), .7, .002, 0)); f = junta(1.4, (tambor('cuerda', -3), 1, 0, 0), (tambor('tom_ff', -4), .9, 0, 0), (caida(130, 52, .02, .2, 1), .5, 0, 0))
    return s, m, f, junta(1.4, (f, 1, 0, 0), (tambor('cuerda_caja', 0), .7, .001, 0), (ruido(1500, 9000, .05), .4, 0, 0)), .7, .22, 2.4
def boom(oscuridad):
    n = int(4.5 * SR); t = T_(n)
    x = junta(4.5, (caida(150, 37, .05, 1.0, 4), 1, 0, 0), (tambor('bombo_ff', -3, 4), .9, 0, 0), (tambor('gran_ff', -7), .6, .002, 0), (tambor('gong', -7, 4.5), .5, 0, 0), (filtro(rng.standard_normal((2, n)), 250 + 9000 * oscuridad * np.exp(-t / .3), .7) * np.exp(-t / .5), .35, 0, 0))
    return sala(x, 4, .45, 2.0)

SUELTOS = {}
aud = salida / 'mesa' / json.loads((salida / 'mesa' / 'pistas.json').read_text()).get('carpeta', 'audio')
def mp3(x, kb):
    tmp = salida / 'suelto.wav'; sf.write(tmp, x.T.clip(-1, 1), SR, subtype='PCM_24')
    return subprocess.run(['ffmpeg', '-v', 'error', '-i', str(tmp), '-c:a', 'libmp3lame', '-b:a', f'{kb}k', '-map_metadata', '-1', '-id3v2_version', '0', '-write_xing', '0', '-f', 'mp3', '-'], capture_output=True, check=True).stdout
def guardar(tipo, v, nombre, piezas, gan, kb=160):
    """piezas: lista de sonidos, o {tono: lista}. Todas las de un juego van en un archivo, una detras de otra."""
    d = dict(n=nombre, gan=round(gan, 2)); juegos = piezas if isinstance(piezas, dict) else {None: piezas}; tot = 0
    for t, L in juegos.items():
        buf, idx = b'', []
        for x in L: assert np.isfinite(x).all(); r = mp3(x, kb); idx.append([len(buf), len(r)]); buf += r
        (aud / f's-{tipo}-{v}{"" if t is None else f"_{t}"}.mp3').write_bytes(buf); tot += len(buf)
        if t is None: d['idx'] = idx
        else: d.setdefault('idx', {})[t] = idx
    SUELTOS.setdefault(tipo, {})[v] = d; print(tipo, v, tot >> 10, 'KB', flush=True)

for v, nombre, fn in (('tribu', 'Tribu', tribu), ('taiko', 'Taikos', taiko), ('oscuro', 'Impacto oscuro', oscuro), ('cine', 'Orquesta con bronces', cine), ('seco', 'Tambores secos', seco)):
    s, m, f, p, t60, cuanto, emp = fn(); guardar('golpes', v, nombre, [.62 * sala(s, t60, cuanto, emp), .8 * sala(m, t60, cuanto, emp), .92 * sala(f, t60, cuanto, emp), .97 * sala(p, t60 * 1.2, cuanto * 1.2, emp), .97 * boom(.5 if v == "oscuro" else 1)], -2.5)

# ---------- redobles: tres fuerzas de cada uno ----------
def tres(L): return [x / np.abs(x).max() * g for x, g in zip(L, (.6, .8, .95))]
cl = palmas(); guardar('redoble', 'palmas', 'Palmas', tres([cl] * 3), -13, 128)
guardar('redoble', 'militar', 'Redoblante real', tres([junta(1.2, (tambor(a, 0, 1), 1, 0, 0), (tambor('cuerda_caja', 2, 1.2), g, 0, 0)) for a, g in (('caja_mp', .1), ('caja_f', .25), ('caja_fff', .45))]), -9, 128)
guardar('redoble', 'toms', 'Toms', tres([junta(1.2, (tambor(a, st, 1.2), 1, 0, 0), (tambor('marco', 0, 1.2), .3, .002, .4)) for a, st in (('tom_f', 0), ('tom_ff2', 0), ('tom_ff', 0))]), -9, 128)

# ---------- subida (6 compases) y aspirada (1 compas y medio) ----------
n = int(6 * B); r = np.linspace(0, 1, n); x = filtro(rng.standard_normal((2, n)), 250 * 2 ** (5.2 * r), 2.2, pasos=1); x = filtro(x, 150 * 2 ** (4.5 * r), .8, 'high', 1) * r ** 2.2
x += np.sin(2 * np.pi * np.cumsum(220 * 2 ** (2 * r ** 1.5)) / SR) * r ** 3 * .22; x[:, -1500:] *= np.linspace(1, 0, 1500)
y = tambor('gong', 5, 1.5 * B / SR)[:, ::-1]; n = y.shape[1]; y = y * np.linspace(0, 1, n) ** 1.6 + .3 * corte(rng.standard_normal((2, n)), 3000, 'high', 2) * np.linspace(0, 1, n) ** 4 * .4; y[:, -500:] *= np.linspace(1, 0, 500)
guardar('efectos', 'aire', 'Subida', [x / np.abs(x).max() * .9, y / np.abs(y).max() * .9], -11, 128)

# ---------- la guitarra del quiebre: 4 compases alineados al drop, en cada tono ----------
def estirar(x, veces, largo):
    """Congela un sonido: lo repite en granos largos con la fase al azar, hasta volverlo una nota sostenida."""
    v = 16384; w = np.hanning(v); n = int(largo * SR); y = np.zeros((2, n + v)); salto = v // 4
    for i in range(0, n, salto):
        a = int(i / veces) % (x.shape[1] - v); F = np.abs(np.fft.rfft(x[:, a:a + v] * w)); y[:, i:i + v] += np.fft.irfft(F * np.exp(2j * np.pi * rng.random(F.shape))) * w
    return y[:, :n]
gu = {}; L4 = int(4 * B)
for t in [int(q) for q in json.loads((salida / 'mesa' / 'pistas.json').read_text())['tonos']]:
    def riff(extra=0):
        g = cargar(separar('htdemucs_6s') / 'guitar.wav', t + extra); a = int(MARGEN + 4 * B); x = fx(g[:, a:a + L4], HighpassFilter(70 if extra else 150), Compressor(-24, 3, 10, 140)); x = x[:, :L4]; x[:, :300] *= np.linspace(0, 1, 300); x[:, -3000:] *= np.linspace(1, 0, 3000); return x / np.abs(x).max()
    x = riff(); r = np.linspace(0, 1, L4); norm = lambda z: nivelar(z, -19) if np.abs(nivelar(z, -19)).max() < .95 else z / np.abs(z).max() * .95
    lejos = filtro(x + .9 * reverb(x, 3.5) * .25, 350 * 2 ** (4.6 * r ** 1.4), 1.0) * (.35 + .65 * r)
    muro = estirar(distorsion(x, 10), 9, 4 * B / SR); muro = filtro(muro / np.abs(muro).max(), 300 * 2 ** (4.5 * r ** 1.3), 1.2) * (.12 + .88 * r ** 1.6)
    alreves = (x + .5 * reverb(x, 2.5) * .5)[:, ::-1] * (.3 + .7 * r); alreves[:, -600:] *= np.linspace(1, 0, 600)
    grave = distorsion(riff(-12), 16); grave = grave / np.abs(grave).max()
    for v, z in dict(eco=x, lejos=lejos, muro=muro, reves=alreves, grave=grave).items(): gu.setdefault(v, {})[t] = [norm(z)]
for v, nombre in (('eco', 'Riff limpio con eco'), ('lejos', 'Riff que se acerca'), ('muro', 'Nota larga que crece'), ('reves', 'Riff al revés'), ('grave', 'Riff grave con pedal')): guardar('guitarra', v, nombre, gu[v], 0)

f = salida / 'mesa' / 'pistas.json'; I = json.loads(f.read_text()); I['sueltos'] = SUELTOS
for k in ('golpes', 'redoble', 'gtr_quiebre'):
    I['pistas'][k] = dict(picos=''); I['variantes'].pop(k, None)
    if k not in I['orden']: I['orden'].insert(I['orden'].index('guitarra') + 1, k)
    for g in I['bloques']['ritmo']: g.pop(k, None)
I['secciones'] = SECC; f.write_text(json.dumps(I, separators=(',', ':'), ensure_ascii=False)); (salida / 'suelto.wav').unlink()
