"""Motor de sonido: osciladores, filtros, bateria, efectos y master. Todo sintetizado, sin samples."""
import numpy as np
from numba import njit
from scipy.signal import butter, sosfilt, oaconvolve, resample_poly
from pedalboard import (Pedalboard, Compressor, HighpassFilter, HighShelfFilter, LowShelfFilter,
                        PeakFilter, Limiter)
import pyloudnorm

SR = 44100
rng = np.random.default_rng(7)      # semilla fija: el mismo codigo da siempre el mismo audio
hz = lambda m, cents=0: 440 * 2 ** ((m - 69 + cents / 100) / 12)


def saw(f, n, fase=0.0):
    """Diente de sierra con polyBLEP: suaviza el salto para que no suene a videojuego."""
    dt = f / SR
    p = (fase + np.arange(n) * dt) % 1.0
    y = 2 * p - 1
    a = p < dt; t = p[a] / dt; y[a] -= t + t - t * t - 1
    b = p > 1 - dt; t = (p[b] - 1) / dt; y[b] -= t * t + t + t + 1
    return y


def supersaw(f, n, voces=7, desafine=14, ancho=1.0):
    """Varias sierras levemente desafinadas y repartidas en estereo: el sonido ancho del genero."""
    L, R = np.zeros(n), np.zeros(n)
    for k in range(voces):
        x = 0 if voces == 1 else 2 * k / (voces - 1) - 1
        s = saw(f * 2 ** (x * desafine / 1200), n, rng.random())
        pan = 0.5 + 0.5 * ancho * x * (1 if k % 2 else -1)
        L += s * np.sqrt(1 - pan); R += s * np.sqrt(pan)
    return np.stack([L, R]) / np.sqrt(voces)


def env(n, a, d, s, r):
    """Envolvente: ataque, caida, sosten y soltado (r queda dentro de n). En segundos."""
    t = np.arange(n) / SR
    e = np.minimum(t / max(a, 1e-4), 1) * (s + (1 - s) * np.exp(-np.maximum(t - a, 0) / max(d, 1e-4)))
    k = min(int(r * SR), n)
    if k: e[-k:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, k))
    return e


@njit(cache=True)
def _svf(x, fc, res, modo):
    y = np.empty_like(x)
    for c in range(x.shape[0]):
        a = b = 0.0
        for i in range(x.shape[1]):
            g = np.tan(np.pi * min(max(fc[i], 20.0), 20000.0) / 44100.0)
            h = 1 / (1 + g * (g + res))
            v3 = x[c, i] - b
            v1 = h * a + g * h * v3
            v2 = b + g * v1
            a = 2 * v1 - a; b = 2 * v2 - b
            y[c, i] = v2 if modo == 0 else x[c, i] - res * v1 - v2
    return y


def filtro(x, fc, q=0.8, tipo='low', pasos=2):
    """Filtro con corte movil: fc puede ser un numero o una curva por muestra."""
    x = np.atleast_2d(np.asarray(x, dtype=np.float64))
    fc = np.broadcast_to(np.asarray(fc, dtype=np.float64), (x.shape[1],)).copy()
    for k in range(pasos):
        x = _svf(x, fc, 1 / (q if k == pasos - 1 else 0.707), 0 if tipo == 'low' else 1)
    return x


def corte(x, f, tipo, orden=4):
    return sosfilt(butter(orden, f, tipo, fs=SR, output='sos'), x)


# ---------- bateria ----------
def bombo():
    """Bombo de club: golpe que cae rapido a 49 Hz, cuerpo largo, un toc en medios y un click arriba."""
    n = int(.46 * SR); t = np.arange(n) / SR
    f = 49 + 120 * np.exp(-t / .028) + 420 * np.exp(-t / .0045)
    cuerpo = np.sin(2 * np.pi * np.cumsum(f) / SR) * (.45 * np.exp(-t / .06) + .75 * np.exp(-(t / .27) ** 2.2))
    toc = np.sin(2 * np.pi * 185 * t) * np.exp(-t / .016) * .35
    click = corte(rng.standard_normal(n), [1800, 9000], 'band', 2) * np.exp(-t / .0035) * .5
    return np.tanh(2.6 * cuerpo + toc + click) * env(n, .0004, 9, 1, .07)


def palmas():
    """El golpe fuerte va al principio: los rebotes tipicos de la palma se juntan en 8 ms para que caiga justo con el bombo."""
    n = int(.4 * SR); t = np.arange(n) / SR; e = np.exp(-t / .07) * .75
    for d, g in ((0, 1), (.004, .7), (.008, .5)): e += np.where(t >= d, np.exp(-(t - d) / .005), 0) * g
    x = rng.standard_normal((2, n)) * .35 + rng.standard_normal(n)
    return corte(corte(x, 850, 'high', 2), 7500, 'low', 2) * e


def platillo(largo, dec, base=1.0):
    n = int(largo * SR); t = np.arange(n) / SR
    m = sum(np.sign(np.sin(2 * np.pi * f * base * t + rng.random() * 6)) for f in (3271, 4187, 5413, 6373, 7829, 8923))
    x = m * .09 + rng.standard_normal((2, n)) * .5
    return corte(x, 7200, 'high') * np.exp(-t / dec) * env(n, .001, 9, 1, .01)


def shaker():
    n = int(.09 * SR); t = np.arange(n) / SR
    return corte(corte(rng.standard_normal((2, n)), 5000, 'high', 2), 12000, 'low', 2) * np.minimum(t / .003, 1) * np.exp(-t / .022) * env(n, .001, 9, 1, .02)


def cuadrar(x, paso, hp=2000, ven=(.035, .06)):
    """Lleva cada golpe de un loop a su semicorchea exacta: mide cuanto se corre cada uno y mueve esa rebanada."""
    y = corte(x.mean(0), hp, 'high', 4); p = np.concatenate([[0], np.cumsum(y ** 2)]); N_ = x.shape[1]
    i = np.arange(N_); des = np.sqrt((p[np.minimum(i + 132, N_)] - p[i]) / 132); ant = np.sqrt((p[i] - p[np.maximum(i - 530, 0)]) / 530)
    nov = np.maximum(des - 1.5 * ant, 0); um = .1 * np.percentile(nov, 99.9); K = int(round(N_ / paso)); dev = np.full(K, np.nan)
    for k in range(K):
        a, b = max(0, int(k * paso - ven[0] * SR)), min(N_, int(k * paso + ven[1] * SR)); j = a + int(np.argmax(nov[a:b]))
        if nov[j] > um: dev[k] = j - k * paso
    dev = np.where(np.isnan(dev), np.nanmedian(dev), dev); out = np.zeros_like(x); f = 88
    for k in range(K):
        ini, sig = k * paso + dev[k], ((k + 1) * paso + dev[k + 1] if k + 1 < K else N_); a = max(0, int(round(ini)) - f); n = int(min(round(sig) - f - a, round(paso)) + f)
        z = x[:, a:a + n].copy(); n = z.shape[1]; z[:, :f] *= np.linspace(0, 1, f); z[:, -3 * f:] *= np.linspace(1, 0, 3 * f); d = int(round(k * paso)) - f + max(0, f - int(round(ini)))
        q = max(0, -d); m = min(n - q, N_ - max(d, 0)); out[:, max(d, 0):max(d, 0) + m] += z[:, q:q + m]
    return out


def domar(x, techo=.3):
    """Redondea los picos de palmas y platillos para que no pinchen mas que el bombo."""
    return techo * np.tanh(x / techo)


def fm(f, n, razon=3.51, indice=4.0, dec=.09):
    """Sintesis FM: un tono modula a otro. Con razon no entera suena a metal."""
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * f * t + indice * np.exp(-t / dec) * np.sin(2 * np.pi * f * razon * t))


def distorsion(x, ganancia):
    """Pedal + parlante de guitarra: satura asimetrico y recorta los agudos asperos."""
    y = resample_poly(corte(x, 130, 'high', 2), 4, 1, axis=1)
    y = np.tanh(ganancia * y + .15); y = np.tanh(1.8 * y - .1)
    y = corte(resample_poly(y, 1, 4, axis=1), 90, 'high', 2)
    return corte(corte(y, 5200, 'low', 2), 7000, 'low', 2)


def tom(m, dec=.13):
    n = int(.45 * SR); t = np.arange(n) / SR; f = hz(m)
    x = np.sin(2 * np.pi * np.cumsum(f * (1 + .7 * np.exp(-t / .018))) / SR) * np.exp(-t / dec)
    return np.tanh(1.5 * (x + corte(rng.standard_normal(n), [900, 4000], 'band', 2) * np.exp(-t / .01) * .25))


def rim():
    n = int(.08 * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 1710 * t) + .6 * np.sin(2 * np.pi * 2560 * t)) * np.exp(-t / .011)


# ---------- espacio ----------
def ir_reverb(t60, agudos=.45, pre=.02):
    """Sala sintetica: ruido que decae, con los agudos apagandose antes que los graves."""
    n = int(t60 * 1.1 * SR); t = np.arange(n) / SR; out = np.zeros((2, n))
    for lo, hi, k in ((180, 500, .9), (500, 1500, 1), (1500, 4500, .75), (4500, 11000, agudos)):
        out += corte(rng.standard_normal((2, n)), [lo, hi], 'band', 2) * np.exp(-6.9 * t / (t60 * k))
    out *= np.minimum(t / .012, 1)
    out = np.concatenate([np.zeros((2, int(pre * SR))), out], 1)
    return out / np.sqrt((out ** 2).sum(1, keepdims=True))


def reverb(x, t60, **k):
    ir = ir_reverb(t60, **k)
    return np.stack([oaconvolve(x[c], ir[c])[:x.shape[1]] for c in (0, 1)])


def eco(x, seg, fb=.45, n=6, lp=4200, hp=350):
    """Eco que rebota de un lado al otro y se oscurece."""
    x = corte(corte(x, lp, 'low', 1), hp, 'high', 2); y = np.zeros_like(x); d = int(seg * SR)
    for k in range(1, n + 1):
        if k * d >= x.shape[1]: break
        y[:, k * d:] += (x[::-1] if k % 2 else x)[:, :-k * d] * fb ** (k - 1)
    return y


# ---------- mezcla ----------
_med = pyloudnorm.Meter(SR)
lufs = lambda x: _med.integrated_loudness(x.T)


def nivelar(x, objetivo):
    """Lleva una pista a un volumen percibido dado (LUFS)."""
    l = lufs(x)
    return x if not np.isfinite(l) else x * 10 ** ((objetivo - l) / 20)


def fx(x, *cadena):
    return Pedalboard(list(cadena))(x.astype(np.float32), SR).astype(np.float64)


def master(x, objetivo=-8.5, techo=-1.0):
    """EQ suave, compresion leve, saturacion y limitador hasta el volumen pedido."""
    x = corte(x, 28, 'high', 2)
    m, s = (x[0] + x[1]) / 2, corte((x[0] - x[1]) / 2, 130, 'high', 2)   # graves en mono
    x = nivelar(np.stack([m + s, m - s]), -14)
    x = fx(x, Compressor(-15, 1.7, 30, 180), HighShelfFilter(9500, 1.2))
    g = objetivo + 14
    for _ in range(5):
        y = x * 10 ** (g / 20)
        y = resample_poly(y, 2, 1, axis=1)                                 # sobremuestreo: menos aspereza
        k = .7; a = np.abs(y); y = np.where(a > k, np.sign(y) * (k + (1.25 - k) * np.tanh((a - k) / (1.25 - k))), y)
        y = resample_poly(y, 1, 2, axis=1)
        y = Limiter(techo - .8, 120)(y.astype(np.float32), SR).astype(np.float64)
        pico = np.abs(resample_poly(y, 4, 1, axis=1)).max()               # pico real entre muestras
        y *= min(1, 10 ** (techo / 20) / pico)
        l = lufs(y)
        if abs(l - objetivo) < .15: break
        g += objetivo - l
    return y
