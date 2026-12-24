#!/usr/bin/env python3
"""Reparte la música descargada en carpetas, según la columna "carpeta" de temas.csv.

Uso:  python organizar.py  CARPETA_DE_DESCARGAS  listas/2026-12-24/temas.csv  CARPETA_DESTINO

Copia los archivos: nunca borra ni mueve los originales.
Lo que no reconoce va a "0 - Sin clasificar". Al final dice qué temas de la lista faltan.
"""
import csv, re, shutil, sys, unicodedata
from pathlib import Path

AUDIO = {".mp3", ".m4a", ".wav", ".aiff", ".aif", ".flac", ".ogg", ".opus"}
MINIMO = 0.6  # parecido mínimo (0 a 1) entre el nombre del archivo y el tema


def palabras(texto):
    texto = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode().lower()
    return set(re.findall(r"[a-z0-9]+", texto.replace("'", "")))


def parecido(a, b):
    return len(a & b) / len(a | b) if a | b else 0


def main():
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    origen, lista, destino = map(Path, sys.argv[1:])
    if not origen.is_dir():
        sys.exit(f"No existe la carpeta {origen}")
    with open(lista, encoding="utf-8-sig", newline="") as f:
        temas = [t for t in csv.DictReader(f) if t["link"] and t["carpeta"] != "Fuera"]
    # Un archivo puede llamarse como el video, "canal - video" o "artista - tema"
    formas = [[palabras(s) for s in (t["titulo_youtube"], t["canal"] + " " + t["titulo_youtube"],
                                     t["artista"] + " " + t["tema"])] for t in temas]
    archivos = sorted(p for p in origen.rglob("*") if p.suffix.lower() in AUDIO
                      and destino.resolve() not in p.resolve().parents)
    encontrados, sin_clasificar = set(), 0
    for p in archivos:
        nombre = palabras(p.stem)
        puntaje, i = max(((max(parecido(nombre, f) for f in fs), i) for i, fs in enumerate(formas)),
                         key=lambda x: x[0], default=(0, 0))
        if puntaje >= MINIMO:
            carpeta = temas[i]["carpeta"]
            encontrados.add(i)
        else:
            carpeta = "0 - Sin clasificar"
            sin_clasificar += 1
        final = destino / carpeta / p.name
        final.parent.mkdir(parents=True, exist_ok=True)
        if final.exists():
            print(f"Ya estaba, no lo piso: {final.name}")
        else:
            shutil.copy2(p, final)
    print(f"\n{len(archivos)} archivos: {len(archivos) - sin_clasificar} clasificados, {sin_clasificar} sin clasificar.")
    faltan = [t for i, t in enumerate(temas) if i not in encontrados]
    if faltan:
        print(f"\nDe la lista faltan {len(faltan)}:")
        for t in faltan:
            print(f"  {t['artista']} - {t['tema']}  {t['link']}")


if __name__ == "__main__":
    main()
