/* La pantalla: la librería que se abre desde el borde, "solo canales", y el botón Guardar. */
const Pant = { lib: false, ab: true };
const angosta = () => innerWidth < 821, soloPistas = () => $('lib').classList.contains('cerr') && $('abajo').classList.contains('cerr');
const guardarPant = () => { clearTimeout(Pant.t); Pant.t = setTimeout(() => { if (!angosta()) Caja.guardar('cosas', 'pantalla', { lib: !$('lib').classList.contains('cerr'), ab: !$('abajo').classList.contains('cerr') }).catch(() => { }); }, 300); };
/** Esconde la librería y el panel de abajo; otra vez trae lo que estaba abierto. */
function pantallaPistas() { const L = $('lib').classList, A = $('abajo').classList; if (soloPistas()) { L.toggle('cerr', !Pant.lib); A.toggle('cerr', !Pant.ab && Pant.lib); } else { Pant.lib = !L.contains('cerr'); Pant.ab = !A.contains('cerr'); L.add('cerr'); A.add('cerr'); } redibujar(); }
/* las pestañas de la librería viven en el borde: siempre a mano, ocupan 30 px */
{ const riel = h('nav', { id: 'riel', 'aria-label': 'Librería' }); $('lib').before(riel); const ubica = () => angosta() ? $('lib').prepend($('libT')) : riel.append($('libT')); ubica(); matchMedia('(max-width:820px)').addEventListener('change', ubica);
  $('libT').addEventListener('click', e => { const k = e.target.dataset?.k, L = $('lib').classList; if (!k || angosta()) return; if (tabLib == k && !L.contains('cerr')) { L.add('cerr'); e.stopPropagation(); } else L.remove('cerr'); }, true);
  new MutationObserver(() => { document.body.classList.toggle('sinlib', $('lib').classList.contains('cerr')); marca($('bPan') || h('i'), soloPistas()); guardarPant(); }).observe($('lib'), { attributes: true, attributeFilter: ['class'] }); new MutationObserver(() => { marca($('bPan') || h('i'), soloPistas()); guardarPant(); }).observe($('abajo'), { attributes: true, attributeFilter: ['class'] });
  $('lib').classList.add('cerr'); Caja.leer('cosas', 'pantalla').then(x => { if (!x || angosta()) return; $('lib').classList.toggle('cerr', !x.lib); $('abajo').classList.toggle('cerr', !x.ab); if (P) redibujar(); }).catch(() => { }); }
/* repetidos: estos ya están en las pestañas de abajo. Siguen andando con el teclado */
$('bTec').hidden = $('bHis').hidden = true;
UI.guardado = t => { const m = t.match(/\d+:\d+.*/); $('gua').textContent = m ? m[0] : /ando/.test(t) ? '…' : 'Falló'; $('bGua').classList.toggle('mal', /No |Sin/.test(t)); };
$('bGua').onclick = ev => menu(ev, [['Guardar versión con nombre…', guardarVersion], ['Ver versiones, o traer un canal de antes…', verVersiones], ['Bajar todo con sus audios', bajarProyecto, '.zip'], '-', ['Se guarda solo con cada cambio', () => { }, '', true]]);
UI.soloPistas = soloPistas;
/* lo que ya dice el botón Guardar no se repite abajo */
new MutationObserver(() => { const e = $('estado'); e.classList.toggle('ya', /^Guarda(do|ndo)/.test(e.textContent)); }).observe($('estado'), { childList: true, characterData: true, subtree: true });
/** Saca todos los solos de una vez. */
function escucharTodo() { P.pistas.forEach(p => p.solo = false); cambio('Escuchar todo'); }
