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

Desde la 1.20: barra del tema para ir a cualquier punto (`ir.js`, con los atajos y el recorrido), modulación a tempo de
cualquier perilla (`modular.js`), ideas con los acordes que suenan en ese lugar (`ideas.js`) y tararear una melodía o un
ritmo para que lo toque un instrumento (`voz.js`, altura con YIN, de Cheveigné y Kawahara 2002).
`riff.js` pasa un riff grabado a notas para otro instrumento y lo corta en semicorcheas. `pc.js` arma la versión para usar
sin Claude ni internet (`local.js` la hace andar desde una carpeta; `pc.txt` es su página, copia de `index.html`).

    pip install numpy scipy soundfile numba pedalboard demucs      # y ffmpeg instalado
    git clone https://github.com/sgossner/VCSL && git clone https://github.com/patchbanks/WaivOps-EDM-HSE
    python estudio/libreria.py VCSL WaivOps-EDM-HSE LIBRERIA       # arma los sonidos
    python estudio/empaquetar.py LIBRERIA estudio/libreria         # los junta en pocas tiras
    python estudio/instrumentos.py FUENTES estudio/libreria       # suma guitarras, vientos y cuerdas (qué clonar: arriba en el archivo)
    python estudio/modelo.py estudio/modelos nmp.onnx             # separador y pasador a notas (nmp.onnx viene en basic-pitch)
    cp ort-wasm-simd-threaded.asyncify.wasm estudio/modelos/ort.bin   # de onnxruntime-web 1.31.1, carpeta dist
    python -m http.server -d estudio                               # abrir localhost:8000
    python estudio/separar.py SALIDA cancion.mp3 otra.mp3          # canciones en pistas, para importar juntas

- `motor.js`: sonido; el mismo código toca en vivo y exporta. `banco.js`: audios, librería y guardado.
- `trabajador.js`: estirar, medir tempo y tonalidad, masterizar y escribir archivos, sin trabar la pantalla.
- `historial.js`: qué cambió y deshacer solo eso, versión visible (`VERSION` y `NOVEDADES`: subirlas en cada entrega), por dónde pasa el sonido, ecualizador en vivo.
- `cambiar.js`: probar otros bombos, palmas o platillos sobre el tema, con recomendaciones. Si la pista es audio
  encuentra los golpes y la pasa a batería; el original vuelve con un click.
- `instrumentos.js`: cambiarle el instrumento a cualquier pista, con recomendaciones según lo que toca, volumen parejo y
  octava acomodada. Si la pista es audio, primero la pasa a notas; el original vuelve con un click.
- `herramientas.js`: de una canción o de las pistas del tema saca riffs, frases, golpes, notas sueltas y efectos, y pasa
  un riff a otro instrumento. `separador.js`: el proceso que separa y escucha notas en la compu de quien lo usa, con la
  placa de video si hay. `ayuda.js`: explicaciones al pasar el mouse y arreglos de un click para la revisión.
- `fluido.js`: graba cada pista en segundo plano, con sus efectos y de a 4 compases, para que escuchar casi no use
  procesador. Volumen, paneo, mudo y solo siguen en vivo; si cambia un efecto o una nota, solo esa pista vuelve al motor en
  vivo hasta que se graba de nuevo. Los tramos quedan en el disco del navegador. Al exportar no interviene. Con las pistas listas
  graba también la mezcla entera (`Mezcla`): escuchar es reproducir un solo audio que ya está en memoria. Al tocar algo
  vuelve a las pistas y la mezcla se rehace sola. Si falta calcular mucho, espera callada una pista antes que perder el tempo.
  Un mismo tramo nunca suena dos veces a la vez (`unaSola`): si no, el volumen pega saltos. Los tramos vacíos no se graban.
- `mover.js`: automatizar cualquier perilla con dibujos listos y el mapa del Espacio 3D (el efecto está en `motor.js`).
- `tocar.js`: tocar un instrumento con el teclado de la compu, el mouse o MIDI, con acordes, notas que combinan e ideas por
  género. `guia.js`: la guía de uso, con buscador.
- `estudio.js`, `arreglo.js`, `editor.js`, `mezcla.js`, `armado.js`: la pantalla. `datos.js`: sonidos, baterías, ritmos.

Los loops de WaivOps son CC BY 4.0: hay que nombrarlos al publicar un tema que los use. VCSL y los chelos de
VSCO 2 Community Edition son dominio público: `git clone https://github.com/sgossner/VSCO-2-CE` y su carpeta como cuarto
argumento de `libreria.py`. Las guitarras y el bajo son de FreePats y la flauta de bambú de Simone Piervergili, también CC0. Demucs y ONNX Runtime son MIT; Basic Pitch, Apache 2.0.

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

### Love Me (JMSN), 125 BPM

Mismo motor de sonido, y una copia fija de la mesa (la de Deléctrico sigue cambiando). La voz va a 83,33 BPM (+3,5 %, sin cambiar el tono): cada pulso suyo dura un pulso y medio del club.

    pip install onnxruntime librosa pedalboard soundfile scipy numba pyloudnorm
    python remix/separar_voz.py "CANCION.mp3" "CARPETA"
    python remix/love_me.py "CARPETA"            # sonidos y mesa
    python remix/love_me.py "CARPETA" mesa       # solo la mesa, si cambio la mezcla
    python -m http.server -d CARPETA/mesa

La mezcla de partida esta en `remix/mesa_love_me/mezcla.js`. No necesita `rubberband` aparte: usa el que trae `ffmpeg`.

**Tres versiones dentro de Sónico** (`remix/sonico/love_me/`): Afterlife a 125 BPM, a lo Juan Hansen a 122 y Mind Against a 124. La voz es un audio al tempo de cada una; el resto son notas y sonidos de la librería. La voz se estira a BPM ÷ 1,5 y no cambia de tono. Con `voz.wav` de `separar_voz.py` en CARPETA y Sónico servido con su librería en el puerto 8130:

    ffmpeg -i voz.wav -af "rubberband=tempo=1.035197:pitch=1:formant=preserved:pitchq=quality:channels=together" -ar 44100 -sample_fmt s16 voz_125.flac   # tempo = BPM / 1,5 / 80,5
    python remix/sonico/love_me/cortes.py CARPETA                                  # dónde se puede cortar la voz sin pisar una sílaba
    node remix/sonico/love_me/armar.js CARPETA afterlife nivelar '[[68,74],[124,130]]'   # nivel de cada pista (niveles.json son los objetivos)
    node remix/sonico/love_me/armar.js CARPETA afterlife zip                       # proyecto para "Abrir proyecto bajado"
    node remix/sonico/love_me/armar.js CARPETA afterlife '[[0,101],[101,202]]'      # audio; con "voz" al final, voz y base sueltas

`archivo.html` es la página donde se escuchan y se bajan. Los audios de la canción no van al repositorio.
