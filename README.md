# MusicSystem

De "me gusta" en Spotify a pendrive listo para compactera.

    Escuchar -> guardar en Download -> MediaHuman -> ordenador.html -> Rekordbox -> pendrive

## Pasos

1. Escuchar los links y guardar en la playlist Download solo lo que guste.
2. Descargar con MediaHuman.
3. Abrir `ordenador.html` con Chrome o Edge y elegir la carpeta de descargas. Escuchar cada tema y
   tocar a qué carpeta va. Muestra cuántos temas y cuánto tiempo hay en cada una. "Crear carpetas" copia todo a `Musica ordenada`, con una playlist
   `.m3u8` por carpeta. Los originales no se tocan.
4. En Rekordbox, importar las `.m3u8`, analizar y exportar al pendrive (abajo).

## Cómo está hecho

- `ordenador.html`: el programa, un solo archivo sin instalación ni internet. Se genera, no se edita.
- `app/plantilla.html`: el código. `python app/armar.py` le mete las listas de `listas/*/temas.csv`.
- La sugerencia sale de esas listas; si el tema no está, del BPM medido: menos de 132 va a After,
  132 o más a Bien arriba. Decide siempre quien escucha.
- `organizar.py`: versión anterior, por consola. Reemplazada por el programa.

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
    cp remix/mesa/* CARPETA_SALIDA/mesa/ && python -m http.server -d CARPETA_SALIDA/mesa

Necesita `ffmpeg` y `rubberband`. Agregar `ritmo` al final de `delectrico.py` rehace solo la batería.
El tercer argumento son los tonos a generar, en semitonos (0 = original).
El audio de la canción no se sube al repo: tiene derechos. Créditos de las muestras en `remix/muestras/CREDITOS.md`.

### Love Me (JMSN), 125 BPM

Mismo motor y misma mesa. La voz va a 83,33 BPM (+3,5 %, sin cambiar el tono): cada pulso suyo dura un pulso y medio del club.

    pip install onnxruntime librosa pedalboard soundfile scipy numba pyloudnorm
    python remix/separar_voz.py "CANCION.mp3" "CARPETA"
    python remix/love_me.py "CARPETA"            # sonidos y mesa
    python remix/love_me.py "CARPETA" mesa       # solo la mesa, si cambio la mezcla
    python -m http.server -d CARPETA/mesa

La mezcla de partida esta en `remix/mesa_love_me.js`. No necesita `rubberband` aparte: usa el que trae `ffmpeg`.
