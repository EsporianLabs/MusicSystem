/* Guía de uso: por tema, con buscador, y un botón que muestra en la pantalla dónde está cada cosa. */
const irTab = k => () => { tabAb = k; $('abajo').classList.remove('cerr'); redibujar(); return $('abT').querySelector(`[data-k=${k}]`); }, irLib = k => () => { $('lib').classList.remove('cerr'); if (innerWidth < 821) $('lib').classList.add('abre'); tabLib = k; libreria(); return $('libT').querySelector(`[data-k=${k}]`); }, enBarra = id => () => $(id), enHerr = t => () => { if (vista != 'arr') ver('arr'); return [...$('herr').querySelectorAll('button')].find(b => b.textContent == t); };
const GUIA = [
  ['Empezar', [
    ['Tema nuevo o remix', 'Click en el nombre del tema, arriba a la izquierda, y “Tema nuevo”. Hay plantillas por género, o “Remix de una canción”, donde cargás tu archivo.', enBarra('bProy')],
    ['Escuchar', 'Barra espaciadora: toca y para. Los minutos están arriba, al lado del botón de tocar.', enBarra('bPlay')],
    ['Ir a un punto', 'La barra del medio es el tema entero: click donde quieras ir. También podés escribir el minuto, 1:32, o el compás, c33, y Enter. La regla de arriba hace lo mismo, más de cerca.', () => $('nav')],
    ['Cómo está armada la pantalla', 'Izquierda: sonidos para usar. Centro: el tema, una fila por pista. Abajo: lo que estás editando.'],
    ['Deshacer', 'Ctrl+Z vuelve atrás hasta 120 pasos. Ctrl+Shift+Z rehace.', enBarra('bUn')]]],
  ['Guardar y volver', [
    ['Se guarda solo', 'Cada cambio se guarda al momento. Cerrás, volvés a abrir y está el mismo tema, en el mismo lugar.', () => $('estado')],
    ['Abrir otro tema', 'Click en el nombre del tema, “Mis temas”. Ahí están todos.', enBarra('bProy')],
    ['Volver a cómo estaba antes', 'En el mismo menú, “Copias de seguridad”, o tocando donde dice “Guardado”. En esta compu hay una de cada vez que abriste el tema y otra cada 10 minutos. En tu cuenta de Claude, la última de cada día por 7 días. Se abren como tema aparte, no pisan nada. También podés guardar una con nombre.', enBarra('bProy')],
    ['Probar algo sin arruinar el tema', '“Guardar una copia”: seguís en la copia y el original queda igual. La versión extendida también se hace en una copia.', enBarra('bProy')],
    ['Copia de seguridad', '“Bajar proyecto con sus audios” arma un .zip con todo. Los audios que importás viven solo en este navegador: si borrás sus datos o cambiás de compu, los necesitás.', enBarra('bProy')]]],
  ['Tocar un instrumento', [
    ['Elegir y tocar', 'Pestaña “Tocar”, abajo. Elegís el instrumento y usás el teclado de la compu: A S D F G H J K son las blancas; W E T Y U, las negras. Z y X cambian de octava. También con el mouse o un teclado MIDI.', irTab('toc')],
    ['Que no se pueda pifiar', 'En el panel, “Solo las que combinan”: cada tecla es una nota de la tonalidad del tema. En “Todas las notas”, las que combinan tienen un punto verde.', irTab('toc')],
    ['Acordes', 'Los siete botones, o las teclas 1 a 7, tocan acordes enteros. El borde verde marca los que van bien después del último; “parecido” comparte dos notas. Si el tema está sonando, muestra qué acorde suena.', irTab('toc')],
    ['Ideas por género', 'A la derecha: elegís el género y te da sonidos, vueltas de acordes y dibujos. ▶ escucha, + lo pone en el tema.', irTab('toc')],
    ['Grabar', '“Grabar lo que toco”: un compás de cuenta y grabás. Queda en la pista “Mi teclado”. Si quedó corrido, doble click en el clip y “Cuantizar”.', irTab('toc')]]],
  ['Armar el tema', [
    ['Mover, alargar, cortar', 'Arrastrá un clip para moverlo y su borde para alargarlo. C es la tijera; otra C o Esc la suelta. Ctrl+E corta donde está el cursor. Supr borra. Ctrl+D duplica. Alt al arrastrar copia.'],
    ['Agregar o sacar compases', 'Arrastrá en la regla para marcar un tramo. Arriba del arreglo aparecen los botones para duplicarlo, quitarlo o insertar silencio.'],
    ['Repetir un tramo', 'Marcalo en la regla y tocá ⟲, o la L.', enBarra('bBuc')],
    ['Subida antes de un drop', 'Click derecho en la regla, “Armar una transición hacia acá”.'],
    ['Versión extendida', 'Menú del nombre del tema. Suma 16 compases de batería al principio y al final para que el DJ mezcle, en un tema aparte.', enBarra('bProy')],
    ['Sesión', 'Una grilla para lanzar clips en vivo y probar combinaciones. Con ● grabás lo que lances y queda en el arreglo.', enBarra('vSes')]]],
  ['Editar notas', [
    ['Abrir el editor', 'Doble click en un clip. Doble click en un lugar vacío de una pista de notas crea uno.', irTab('clip')],
    ['Escribir', 'Click pone una nota, arrastrar la mueve, el borde la alarga. Las barras de abajo son la fuerza.', irTab('clip')]]],
  ['Cambiar sonidos', [
    ['Cambiar un kick o una batería', 'Pestaña “Cambiar sonido”: escucha el que hay, te recomienda parecidos y los prueba en el tema mientras suena.', irTab('cam')],
    ['Cambiar un instrumento', 'Botón “Cambiar” de la pista. Guitarras, vientos, cuerdas, teclas y sintes: cada click lo prueba sobre el tema, con el mismo volumen y en la octava donde ese instrumento suena bien. “El original” lo devuelve como estaba.', irTab('cam')],
    ['Pasar un sonido de ambiente a guitarra o viento', 'El mismo botón. Si la pista es audio, escucha qué notas tiene y las escribe. Si es ruido, un golpe o una subida, no hay notas: pone el acorde del tema en esos lugares.', irTab('cam')],
    ['Qué guitarra para qué', 'Para un colchón, “Guitarra infinita” o “Muro de guitarras”: no se apagan. Para punteos y melodías, la limpia, la cálida o la de distorsión. Sumale reverb y eco con las perillas del mismo panel.', irTab('cam')],
    ['Usar tus archivos', 'En “Mis sonidos”, “Sumar audios” o “Sumar carpeta”. También podés arrastrarlos a la ventana. Se adaptan solos al tempo.', irLib('mios')]]],
  ['Ideas y voz', [
    ['Ideas que combinan', 'Mira los acordes que suenan en ese lugar, en las notas o en los audios, y escribe bajos, arpegios, melodías y fondos con esas notas. “Dame otras” trae más.', irTab('ide')],
    ['Tararear', 'Grabás tu voz y sale tocada por un instrumento. Elegís el sonido y si la pasa a arpegio, quintas u octavas, sin volver a cantar.', irTab('voz')],
    ['Ritmo con la boca', '“Pum” es bombo, “ka” es caja, “ts” es platillo.', irTab('voz')],
    ['Tu voz como instrumento', 'Con la toma hecha, “Hacer un instrumento con mi voz”: una nota tuya se toca en todo el teclado.', irTab('voz')]]],
  ['Efectos', [
    ['Agregar', 'Pestaña “Sonido y efectos”, “+ Efecto”. “Cadenas listas” suma varios ya combinados.', irTab('dis')],
    ['Trabajar en uno solo', '“Solo este” achica los demás. El guion achica uno. “Achicar todos” los deja como tiras con su nombre: click en una y se abre. Achicar no apaga: para apagar está el ●.', irTab('dis')],
    ['Entender una perilla', 'Dejá el mouse quieto un segundo encima: dice qué hace, qué significa el valor que tiene y ofrece ajustes.', irTab('dis')],
    ['Aplicarlo a varias pistas', 'Agrupalas y poné el efecto en el grupo. Click derecho en la pista para agrupar.']]],
  ['Automatizar', [
    ['Que algo se mueva solo', 'Elegí la pista y tocá la pestaña “Automatizar”, abajo. Elegís qué se mueve (filtro, reverb, paneo, volumen), con qué dibujo y en qué parte del tema. “Poner en el tema” lo hace.', irTab('aut')],
    ['Desde una perilla', 'Cada perilla de “Sonido y efectos” tiene una ∿ al lado. Un click y elegís cómo se mueve. Si está en rojo, ya tiene curva.', irTab('dis')],
    ['Retocar la curva', 'Queda dibujada debajo de la pista. Click pone un punto, arrastrar lo mueve, doble click lo saca, Shift y arrastrar dibuja a mano. La A la muestra o la esconde.'],
    ['Modular: todo el tiempo', '“Todo el tiempo (modular)” hace que una perilla vaya y venga a tempo durante todo el tema: wah, trémolo, robot, de lado a lado.', irTab('aut')],
    ['Ver qué se mueve en cada pista', 'Si al lado del nombre dice ∿3, hay tres cosas que se mueven solas. Click y las ves dibujadas.'],
    ['Verlas y borrarlas', 'En la pestaña “Automatizar”, a la izquierda, está dibujado todo lo que ya se mueve en esa pista. La ✕ lo borra.', irTab('aut')]]],
  ['Espacio 3D', [
    ['Abrir un sonido', 'En “Sonido y efectos”, “Espacio 3D”: abierto, te rodea, gira alrededor, al fondo. En el mapa sos el punto del medio y arrastrás el sonido.', irTab('dis')],
    ['Que se note', 'El ancho se siente por contraste. Si todo está abierto, nada suena abierto. Bombo, bajo y voz principal al centro; uno o dos sonidos bien abiertos; uno al fondo.'],
    ['Auriculares y club', 'En auriculares se siente alrededor. En parlantes se siente ancho y profundo, no atrás tuyo. Si el club suma todo a mono, no se pierde el sonido, solo el ancho.']]],
  ['Sacar partes de una canción', [
    ['Herramientas', 'Cargás una canción y la separa en voz, batería, bajo, guitarra, piano y el resto. Te deja riffs, frases, golpes y efectos para usar.', irLib('her')],
    ['Que un sinte toque el riff de la guitarra', 'Pestaña “Riff y cortes”, abajo. Elegís un sonido y escribe las notas en una pista nueva, en el mismo lugar. Podés pedir solo la melodía, solo los graves o acordes con ese ritmo.', () => abrirRiff('notas')],
    ['Hacerle cortes', 'En “Riff y cortes”, “Cortes”: 16 casilleros por compás. Prendido suena, apagado es silencio. Primero lo escuchás solo; “Poner en un canal nuevo” lo lleva al tema.', () => abrirRiff('cortes')],
    ['Tocar un riff con otro instrumento', 'La ♪ de un riff lo pasa a piano, guitarra, saxo, flauta, chelos y otros. Los tres puntos lo dan vuelta, lo cortan o arman uno nuevo.', irLib('her')],
    ['Usar tus plugins VST', 'En los tres puntos del canal, “Usar un VST en esta pista”. Necesita la app de Sónico instalada desde Claude para Windows. Un efecto va en cualquier canal; un instrumento, en uno de notas. Si no aparece alguno, “Buscar de nuevo” o “Agregar carpeta…”.', () => sel.pista && $('cadena')],
    ['Usar el mismo armado en otra canción', 'Menú del nombre del tema, “Usar este armado con otra canción”: copia estructura, sonidos y mezcla.', enBarra('bProy')]]],
  ['Si tocaste algo sin querer', [
    ['Guardar', 'Se guarda solo con cada cambio. Si apagás la compu, al volver está donde lo dejaste. El botón “Guardar”, arriba, le pone nombre a una versión para poder volver.', enBarra('bGua')],
    ['Recuperar un solo canal', '“Guardar”, “Ver versiones”: al lado de cada una, “Traer un canal”. Entra abajo del actual, sin borrar nada.', () => verVersiones()],
    ['Historial', 'Pestaña “Historial”, abajo. Cada renglón dice la hora, la pista y de cuánto a cuánto. Click: te lleva a lo que tocaste. “Deshacer solo esto” no pierde lo que hiciste después.', irTab('his')],
    ['En qué pista estás', 'Arriba del panel de abajo está el nombre de la pista y por dónde pasa su sonido. Un filtro puede estar en el grupo o en el máster. ∿ quiere decir que se mueve solo.', () => $('cadena')],
    ['Perillas que se mueven solas', 'Tienen el arco rojo. Si las movés, sube o baja toda su curva. Para dejarlas fijas: click derecho, “Borrar curva”.']]],
  ['Mezcla y exportar', [
    ['Volúmenes', 'Pestaña “Mezcla”. M silencia, S deja sola esa pista. Si falta algo, fijate que no haya quedado una S prendida.', irTab('mez')],
    ['Qué arreglar', 'Pestaña “Revisión”: escucha el tema y dice qué corregir para un equipo grande, con botones que lo arreglan.', irTab('rev')],
    ['Exportar', 'Elegís para club, para streaming o para mandar a masterizar, en WAV o MP3, entero o en pistas separadas.', enBarra('bExp')]]],
  ['Si se corta el sonido', [
    ['Fluida', 'Abajo a la derecha dice “Fluida” y un porcentaje. Cada pista se graba sola en segundo plano, empezando por donde está el cursor. No hace falta esperar al 100% para tocar.', () => $('flu')],
    ['Preparando el sonido', 'La primera vez que tocás un tema pesado graba el pedazo donde estás antes de arrancar. Son unos segundos. Si apretás de nuevo, arranca igual.'],
    ['Cuando cambiás algo', 'Volumen, paneo, mudo y solo no obligan a grabar de nuevo. Un efecto o una nota, solo esa pista. La próxima vez que abras el tema ya va a estar.'],
    ['Si igual se corta', 'Cerrá otros programas pesados y pestañas. En una notebook, enchufala: con batería baja la velocidad.']]],
  ['Atajos', [
    ['Más lugar para los canales', 'La F esconde los paneles y deja solo los canales. La librería se abre desde las palabras del borde izquierdo; otro click la cierra.', () => $('riel')],
    ['La lista entera', 'Apretá ? en cualquier momento, o el botón “Atajos” de acá arriba. Son los de Ableton, y la C es la tijera.'],
    ['Zoom', 'Ctrl+rueda, + y −. Z acerca a lo elegido, X vuelve, W muestra todo.']]],
  ['Créditos y límites', [
    ['Qué no hace', 'No abre proyectos de Ableton. Los plugins VST, solo en la app para Windows y en formato VST3. Para seguir en otro programa, exportá las pistas por separado.'],
    ['De dónde salen los sonidos', 'Instrumentos y percusión: Versilian Community Sample Library y VSCO 2 Community Edition. Guitarras y bajo: FreePats. Flauta de bambú: Simone Piervergili. Todo eso es dominio público: podés vender y editar temas hechos con esos sonidos. Loops de batería: WaivOps EDM-HSE, de Patchbanks (CC BY 4.0): si publicás un tema que los use, nombralos.'],
    ['Con qué está hecho', 'Plugins VST: pedalboard, de Spotify (GPLv3). Separar canciones: Demucs, de Meta (MIT). Pasar a notas: Basic Pitch, de Spotify (Apache 2.0). Los dos corren con ONNX Runtime, de Microsoft (MIT). Estirado de audio: Signalsmith Stretch (MIT). MP3: lamejs (LGPL).']]]
];
const pelar = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function mostrar(f) { cerrar(); setTimeout(() => { const e = f(); if (!e) return; e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); e.classList.add('mira'); setTimeout(() => e.classList.remove('mira'), 3200); }, 60); }
let temaG = 0;
let abrirGuia = function (t = temaG) {
  const X = h('div', { class: 'guX' }), T = h('div', { class: 'guT', role: 'tablist' }), una = ([n, x, f]) => [h('h4', {}, n), h('p', {}, x), f ? h('button', { class: 'mos', onclick: () => mostrar(f) }, 'Mostrame dónde') : ''];
  const pon = (t, q = '') => { const w = pelar(q).split(/\s+/).filter(Boolean); if (!w.length) temaG = t; T.replaceChildren(...GUIA.map(([n], i) => h('button', { role: 'tab', 'aria-selected': String(!w.length && i == t), onclick: () => { B.value = ''; pon(i); } }, n))); if (!w.length) X.replaceChildren(h('h3', {}, GUIA[t][0]), ...GUIA[t][1].flatMap(una)); else { const R = GUIA.flatMap(([n, L]) => L.filter(x => w.every(p => pelar(n + ' ' + x[0] + ' ' + x[1]).includes(p)))); X.replaceChildren(h('h3', {}, R.length ? 'Encontré esto' : 'No encontré nada con eso'), ...R.flatMap(una)); } X.scrollTop = 0; };
  const B = h('input', { type: 'search', placeholder: 'Buscar: cortar, eco, grabar, guardar…', 'aria-label': 'Buscar en la guía', oninput: () => pon(temaG, B.value) }); const d = ventana('Cómo se usa', h('div', { class: 'guC' }, h('b', {}, 'Cómo se usa'), B, h('button', { onclick: cerrar }, 'Cerrar')), h('div', { class: 'guB' }, T, X)); d.classList.add('gui'); d.addEventListener('close', () => d.classList.remove('gui'), { once: true }); pon(t); B.focus();
};
/* Datos de rendimiento: cortes de audio, núcleos y cuánto está listo, para encontrar por qué se traba. Apagado salvo que quien lo usa lo prenda. Apagado, borra lo que hubiera. */
const Medir = { si: false, async poner(v) { this.si = v; await Caja.guardar('cosas', 'medir', v).catch(() => { }); if (!v) await nube?.doc('rendimiento').delete().catch(() => { }); } };
Caja.leer('cosas', 'medir').then(v => { Medir.si = v === true; }).catch(() => { }); { let n = 0; const t = setInterval(() => { if (++n > 60 || Medir.si) return clearInterval(t); if (nube) { clearInterval(t); nube.doc('rendimiento').delete().catch(() => { }); } }, 2000); }
{ let u = 0, seg = 0, ant = 0; setInterval(() => { if (!M?.sonando) return; seg += 5; const c = ctx.playbackStats?.underrunEvents ?? ctx.playoutStats?.fallbackFramesEvents ?? -1; if (c > ant + 2) { Fluido.fragil = true; Fluido.tF = Date.now(); } else if (Fluido.fragil && Date.now() - Fluido.tF > 45e3) Fluido.fragil = false; if (!Medir.si) { ant = Math.max(ant, c); return; } if (c > ant || seg % 60 == 0) { if (Date.now() - u < 3e4) return; u = Date.now(); ant = c; const F = [...M.pis.values()].filter(x => Fluido.sirve(x.p)); nube?.doc('rendimiento').set({ fecha: u, tema: P.n, cortes: c, segundos: seg, nucleos: navigator.hardwareConcurrency, memoria: navigator.deviceMemory || 0, fluida: $('flu').textContent, grabadas: F.filter(x => x.frio).length, pistas: F.length, malas: Fluido.mal.size, disco: !!Disco.db, mb: Math.round(Fluido.peso / 1e6), nav: navigator.userAgent }).catch(() => { }); } }, 5000); }
