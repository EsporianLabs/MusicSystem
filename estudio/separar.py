"""Separa una o muchas canciones en voz, batería, bajo, guitarra, piano y lo demás, listas para Sónico.

    python estudio/separar.py SALIDA cancion.mp3 [otra.wav ...]

Por cada canción deja una carpeta en SALIDA con seis archivos FLAC del mismo largo. En Sónico se importan
los seis juntos (Tema nuevo > Remix de una canción): los mide como una sola canción y los alinea al tempo.

Usa Demucs (Meta AI, licencia MIT), modelo htdemucs_6s. Tarda más o menos lo que dura el tema en una PC sin placa de video.
Necesita: pip install demucs soundfile, y ffmpeg instalado.
"""
import subprocess
import sys
import tempfile
from pathlib import Path

import soundfile as sf


def separar(cancion: Path, salida: Path) -> Path:
    destino = salida / cancion.stem
    destino.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp) / "entrada.wav"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(cancion), "-ar", "44100", "-ac", "2", str(wav)], check=True)
        subprocess.run([sys.executable, "-m", "demucs", "-n", "htdemucs_6s", "--float32", "--clip-mode", "none", "-o", tmp, str(wav)], check=True)
        partes = {p.stem: sf.read(p, always_2d=True) for p in sorted((Path(tmp) / "htdemucs_6s" / "entrada").glob("*.wav"))}
        # todas bajan lo mismo: si cada una se ajustara por su cuenta, la suma dejaría de ser la canción
        baja = min(1, 0.98 / max(abs(audio).max() for audio, _ in partes.values()))
        for nombre, (audio, sr) in partes.items():
            if abs(audio).max() > 1e-3:  # si no, el modelo no encontró ese instrumento
                sf.write(destino / f"{cancion.stem} - {nombre}.flac", audio * baja, sr, subtype="PCM_16")
    return destino


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    for archivo in sys.argv[2:]:
        print("Listo:", separar(Path(archivo), Path(sys.argv[1])))
