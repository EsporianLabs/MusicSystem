# MusicSystem

De "me gusta" en Spotify a pendrive listo para compactera.

    Spotify -> temas.csv (lista clasificada) -> playlist Download -> MediaHuman -> organizar.py -> Rekordbox -> pendrive

## Pasos para cada fecha

1. Mandarle a Claude capturas de Spotify. Devuelve `listas/FECHA/` con la lista y los scripts.
2. Abrir youtube.com en Chrome, F12, pestaña Console, pegar el archivo `.js` que manda Claude y Enter.
   Los temas seguros van a la playlist Download; lo nuevo va a "Para escuchar", y de ahí se pasa a
   mano a Download lo que guste. (Los `.local.js` no se suben al repo porque llevan links personales.)
   Si Chrome no deja pegar, escribir `allow pasting`, Enter, y pegar de nuevo.
3. Descargar con MediaHuman, como siempre.
4. Repartir en carpetas (necesita Python 3). Copia, nunca borra:

       python organizar.py "CARPETA_DE_DESCARGAS" listas/2026-12-24/temas.csv "CARPETA_DESTINO"

5. Importar las carpetas en Rekordbox, analizar y ordenar por BPM. Escuchar los que desentonen:
   la clasificación es por artista y género, no por BPM medido.
6. Exportar al pendrive (abajo).

Para cambiar un tema de carpeta, editar la columna `carpeta` de `temas.csv`.

## Pendrive

Basado en guías de terceros y foros de Pioneer DJ; no se pudo abrir la documentación oficial.

1. Copiar a la compu lo que haya en el pendrive: formatear borra todo.
2. Formatear en **FAT32**, con tabla de particiones **MBR**. NTFS no lo lee ninguna compactera, y
   exFAT falla en las viejas (CDJ-2000, NXS, NXS2, XDJ-RX, RX2).
3. En Rekordbox, modo **EXPORT** (no PERFORMANCE). Analizar todo antes de exportar.
4. Clic derecho en la playlist > Exportar playlist > el pendrive. Arrastrar los MP3 con el
   explorador de archivos no sirve: la compactera no ve playlists, grillas ni cues.
5. Esperar a que termine y expulsar el pendrive desde Rekordbox. Sacarlo antes puede corromper la base.
6. La CDJ-3000X lee solo la biblioteca nueva (OneLibrary, antes Device Library Plus); las viejas, la
   clásica. Conviene dejar las dos en el pendrive.
7. Llevar dos pendrives, de marcas distintas, y probarlos antes en una compactera.

## Remixes

`remix/delectrico.py` arma los sonidos de un remix de Deléctrico (indie dance / melodic techno, 124 BPM)
y `remix/mesa/` es la mesa de mezcla web: curvas de automatización, EQ, compresor, reverb, eco y sidechain
por pista. Prueba de concepto: el arreglo está escrito a mano para ese tema.

    pip install demucs librosa pedalboard soundfile scipy numba pyloudnorm
    python remix/delectrico.py "CANCION.mp3" "CARPETA_SALIDA" 0,-3,-2,2
    for t in 0 -3 -2 2; do python remix/variantes.py "CANCION.mp3" "CARPETA_SALIDA" $t; done   # sonidos alternativos
    python remix/variantes.py unir "CARPETA_SALIDA" && python remix/variantes.py compactar "CARPETA_SALIDA"
    python remix/quiebre.py "CANCION.mp3" "CARPETA_SALIDA"     # golpes, redobles y guitarras de antes de cada drop
    for t in 0 -3 -2 2; do python remix/grooves.py "CANCION.mp3" "CARPETA_SALIDA" $t; done     # grooves de las versiones y notas para el teclado
    python remix/grooves.py achicar "CARPETA_SALIDA" && python remix/grooves.py unir "CARPETA_SALIDA"
    node remix/versiones.js CARPETA_SALIDA/mesa/pistas.json CARPETA_SALIDA/mesa/versiones.json   # la oficial y las cinco alternativas
    cp remix/mesa/* CARPETA_SALIDA/mesa/ && python -m http.server -d CARPETA_SALIDA/mesa

Necesita `ffmpeg` y `rubberband`. Agregar `ritmo` al final de `delectrico.py` rehace solo la batería.
El tercer argumento son los tonos a generar, en semitonos (0 = original).
El audio de la canción no se sube al repo: tiene derechos. Créditos de las muestras en `remix/muestras/CREDITOS.md`.
