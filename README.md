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
- La sugerencia sale de esas listas; si el tema no está, del BPM medido: menos de 132 va a Set 1,
  132 o más a Set 2. Decide siempre quien escucha.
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

## Sónico, el estudio

`estudio/` es un estudio de producción web, tipo Ableton o Logic simplificado, que sirve para cualquier canción:
arreglo, sesión, editor de notas y de audio, instrumentos, efectos, automatización, mezcla, grabación, revisión
para club y exportación en WAV, MP3 o pistas separadas. No usa servidor: todo corre en el navegador.

    pip install numpy scipy soundfile numba pedalboard demucs      # y ffmpeg instalado
    git clone https://github.com/sgossner/VCSL && git clone https://github.com/patchbanks/WaivOps-EDM-HSE
    python estudio/libreria.py VCSL WaivOps-EDM-HSE LIBRERIA       # arma los sonidos
    python estudio/empaquetar.py LIBRERIA estudio/libreria         # los junta en pocas tiras
    python -m http.server -d estudio                               # abrir localhost:8000
    python estudio/separar.py SALIDA cancion.mp3 otra.mp3          # canciones en pistas, para importar juntas

- `motor.js`: sonido; el mismo código toca en vivo y exporta. `banco.js`: audios, librería y guardado.
- `trabajador.js`: estirar, medir tempo y tonalidad, masterizar y escribir archivos, sin trabar la pantalla.
- `estudio.js`, `arreglo.js`, `editor.js`, `mezcla.js`, `armado.js`: la pantalla. `datos.js`: sonidos, baterías, ritmos.

Los loops de WaivOps son CC BY 4.0: hay que nombrarlos al publicar un tema que los use. VCSL es dominio público.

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
