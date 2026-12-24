"""Separa la voz de una cancion con Kim_Vocal_2 (comunidad de Ultimate Vocal Remover), corriendo en la CPU.

    python remix/separar_voz.py "CANCION.mp3" "CARPETA"        -> CARPETA/voz.wav y CARPETA/base.wav

El modelo es un archivo de datos ONNX: se baja una vez de Hugging Face y se comprueba su huella."""
import sys, hashlib, subprocess, urllib.request
from pathlib import Path
import numpy as np, soundfile as sf, onnxruntime as ort

URL = 'https://huggingface.co/diarizeapp/uvr-kim-vocal-2/resolve/main/Kim_Vocal_2.fp16.onnx'
HUELLA = '5154a96ef50c302d6fa82f93f6286aee794db7b296c7d316e16abc72c409cd18'
SR, N, H, F, T = 44100, 7680, 1024, 3072, 256                       # medidas fijas del modelo
VEN = np.hanning(N + 1)[:-1].astype('f4'); L = H * (T - 1); UTIL = L - N


def espectro(c):
    p = np.pad(c, ((0, 0), (N // 2, N // 2)), mode='reflect')
    return np.fft.rfft(np.stack([p[:, k * H:k * H + N] * VEN for k in range(T)], 1), axis=-1)


def audio(S):
    fr = np.fft.irfft(S, n=N, axis=-1) * VEN; o = np.zeros((2, N + L)); d = np.zeros(N + L)
    for k in range(T): o[:, k * H:k * H + N] += fr[:, k]; d[k * H:k * H + N] += VEN * VEN
    return (o / np.maximum(d, 1e-8))[:, N // 2:N // 2 + L]


def separar(cancion, carpeta):
    carpeta = Path(carpeta); carpeta.mkdir(parents=True, exist_ok=True); m = carpeta / 'Kim_Vocal_2.onnx'
    if not m.exists(): urllib.request.urlretrieve(URL, m)
    assert hashlib.sha256(m.read_bytes()).hexdigest() == HUELLA, 'el modelo bajado no es el esperado'
    tmp = carpeta / 'cancion.wav'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(cancion), '-ar', str(SR), '-ac', '2', '-c:a', 'pcm_f32le', str(tmp)], check=True)
    x = sf.read(tmp, dtype='f4')[0].T; n = x.shape[1]; tmp.unlink()
    s = ort.InferenceSession(str(m), providers=['CPUExecutionProvider']); ent = s.get_inputs()[0].name
    X = np.pad(x, ((0, 0), (L, L))); out = np.zeros(X.shape); W = np.zeros(X.shape[1]); v = np.hanning(L) + 1e-6
    for i in range(L - UTIL, L + n, UTIL // 2):                     # tramos de 6 s que se pisan a la mitad
        c = X[:, i:i + L]
        if c.shape[1] < L: break
        S = espectro(c)[:, :, :F]; a = np.stack([S[0].real, S[0].imag, S[1].real, S[1].imag]).transpose(0, 2, 1)[None].astype('f4'); a[:, :, :3] = 0
        r = s.run(None, {ent: a})[0][0].transpose(0, 2, 1); Z = np.zeros((2, T, N // 2 + 1), complex)
        Z[0, :, :F] = r[0] + 1j * r[1]; Z[1, :, :F] = r[2] + 1j * r[3]; out[:, i:i + L] += audio(Z) * v; W[i:i + L] += v
    voz = (out / np.maximum(W, 1e-9))[:, L:L + n] * 1.009
    for k, y in (('voz', voz), ('base', x - voz)): sf.write(carpeta / f'{k}.wav', y.T.astype('f4'), SR, subtype='FLOAT')


if __name__ == '__main__': separar(*sys.argv[1:3])
