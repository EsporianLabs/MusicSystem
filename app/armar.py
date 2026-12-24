#!/usr/bin/env python3
"""Mete las listas de temas (listas/*/temas.csv) adentro del programa. Uso: python app/armar.py"""
import csv, json
from pathlib import Path

raiz = Path(__file__).resolve().parent.parent
temas = []
for lista in sorted(raiz.glob("listas/*/temas.csv")):
    with open(lista, encoding="utf-8-sig", newline="") as f:
        for t in csv.DictReader(f):
            if t["carpeta"][:1].isdigit() and t["link"]:
                temas.append([int(t["carpeta"][0]) - 1, t["titulo_youtube"],
                              t["canal"] + " " + t["titulo_youtube"], t["artista"] + " " + t["tema"]])
html = (raiz / "app/plantilla.html").read_text(encoding="utf-8")
datos = json.dumps(temas, ensure_ascii=False).replace("<", "\\u003c")
(raiz / "ordenador.html").write_text(html.replace("/*CONOCIDOS*/[]", datos), encoding="utf-8")
print(len(temas), "temas conocidos -> ordenador.html")
