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

## Sónico, el estudio

`estudio/` es un estudio de producción web, tipo Ableton o Logic simplificado, que sirve para cualquier canción:
arreglo, sesión, editor de notas y de audio, instrumentos, efectos, automatización, mezcla, grabación, revisión
para club y exportación en WAV, MP3 o pistas separadas. No usa servidor: todo corre en el navegador.

    pip install numpy scipy soundfile numba pedalboard demucs      # y ffmpeg instalado
    git clone https://github.com/sgossner/VCSL && git clone https://github.com/patchbanks/WaivOps-EDM-HSE
    python estudio/libreria.py VCSL WaivOps-EDM-HSE LIBRERIA       # arma los sonidos
    python estudio/empaquetar.py LIBRERIA estudio/libreria         # los junta en pocas tiras
    python estudio/modelo.py estudio/modelos nmp.onnx             # separador y pasador a notas (nmp.onnx viene en basic-pitch)
    cp ort-wasm-simd-threaded.asyncify.wasm estudio/modelos/ort.bin   # de onnxruntime-web 1.31.1, carpeta dist
    python -m http.server -d estudio                               # abrir localhost:8000
    python estudio/separar.py SALIDA cancion.mp3 otra.mp3          # canciones en pistas, para importar juntas

- `motor.js`: sonido; el mismo código toca en vivo y exporta. `banco.js`: audios, librería y guardado.
- `trabajador.js`: estirar, medir tempo y tonalidad, masterizar y escribir archivos, sin trabar la pantalla.
- `cambiar.js`: probar otros bombos, palmas o platillos sobre el tema, con recomendaciones. Si la pista es audio
  encuentra los golpes y la pasa a batería; el original vuelve con un click.
- `herramientas.js`: de una canción o de las pistas del tema saca riffs, frases, golpes, notas sueltas y efectos, y pasa
  un riff a otro instrumento. `separador.js`: el proceso que separa y escucha notas en la compu de quien lo usa, con la
  placa de video si hay. `ayuda.js`: explicaciones al pasar el mouse y arreglos de un click para la revisión.
- `fluido.js`: mezcla el tema en segundo plano, de a 4 compases, para que escuchar casi no use procesador; lo que se
  cambia vuelve al motor en vivo hasta que se mezcla de nuevo. Al exportar no interviene.
- `estudio.js`, `arreglo.js`, `editor.js`, `mezcla.js`, `armado.js`: la pantalla. `datos.js`: sonidos, baterías, ritmos.

Los loops de WaivOps son CC BY 4.0: hay que nombrarlos al publicar un tema que los use. VCSL y los chelos de
VSCO 2 Community Edition son dominio público: `git clone https://github.com/sgossner/VSCO-2-CE` y su carpeta como cuarto
argumento de `libreria.py`. Demucs y ONNX Runtime son MIT; Basic Pitch, Apache 2.0.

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

### El remix dentro de Sónico

`remix/sonico/` pasa la mezcla de la mesa a un proyecto de Sónico y arma dos versiones épicas, Catedral y Amanecer.
Se corre desde una carpeta de trabajo con `imp/` y `entrega/`, la mesa en localhost:8131 (con un `mudo.html` vacío)
y `estudio/` en localhost:8130 (con `imp/` adentro).

    node remix/sonico/imprimir.js kick,bajo,palmas,...,ref,seco   # cada canal de la mesa por separado
    python remix/sonico/cortar.py                                 # tramos con sonido, en FLAC
    node remix/sonico/armar.js                                    # proyecto oficial (remix.js)
    node remix/sonico/comparar.js '[["a",0,32,1]]' && python remix/sonico/comparar.py '[["a",0,32,1]]'   # ¿suena igual?
    node remix/sonico/versiones.js catedral                       # versiones épicas (epicas.js)

`piezas.py` y `editable.js` rearman Amanecer con sonidos sueltos y notas, para cambiarle cualquier cosa.

Necesita `ffmpeg` y `rubberband`. Agregar `ritmo` al final de `delectrico.py` rehace solo la batería.
El tercer argumento son los tonos a generar, en semitonos (0 = original).
El audio de la canción no se sube al repo: tiene derechos. Créditos de las muestras en `remix/muestras/CREDITOS.md`.
