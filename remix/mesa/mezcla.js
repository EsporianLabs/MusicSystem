// Mezcla de partida. Cada numero suelto es un valor fijo; cada lista es una curva [compas, valor, compas, valor...]
const NOMBRES = {
  toma: ['Toma', 'Lo que grabaste con el teclado.'],
  golpes: ['Golpes', 'Los tambores que anuncian el drop, y el boom. Se eligen en Antes del drop.'], gtr_quiebre: ['Guitarra del quiebre', 'La guitarra que queda sola antes del drop. Se elige en Antes del drop.'], stab: ['Acordes cortos', 'Golpes de acorde a contratiempo.'], lead: ['Lead', 'Melodía principal de sinte. No suena cuando canta la voz.'], coro: ['Coro', 'Voces sintéticas largas, de fondo.'], sub: ['Sub grave', 'Una nota muy grave y sostenida, más para sentir que para oír.'],
  kick: ['Kick', 'El bombo. Es el que manda: el resto se acomoda a él.'], bajo: ['Rolling bass', "El 'taca-taca' en los graves: semicorcheas de sierra con el filtro que se cierra rápido."],
  palmas: ['Palmas', 'Marcan el segundo y cuarto golpe.'], platillos: ['Platillos', 'Hi-hats y ride. El abierto cae justo entre bombo y bombo.'],
  percus: ['Percusión', 'Tablas, toms, shaker y cencerro. Acá está el groove.'], loop: ['Loop house', 'Loops de batería reales, sin su bombo, para que no suene a máquina.'],
  guitarra: ['Guitarra', 'El riff original de Deléctrico.'], guitarra_dist: ['Guitarra distorsión', 'El mismo riff con pedal, cortado en semicorcheas. Empuja los drops.'],
  voz: ['Voz', 'La voz original, separada y limpiada.'], cortes: ['Cortes de voz', 'Pedacitos de voz con eco que contestan en los drops.'],
  arpegio: ['Arpegio metálico', "El 'taca-taca' agudo: usa las mismas notas del riff."], sinte: ['Sinte de fondo', 'Melodía metálica, atrás de la guitarra.'],
  colchon: ['Colchón', 'Acordes largos y oscuros que dan profundidad.'], piano: ['Piano', 'Apenas presente, solo en los breaks.'],
  redoble: ['Redoble', 'Se acelera hasta el quiebre. Se elige en Antes del drop.'], efectos: ['Efectos', 'Barridos, platillos al revés e impactos: avisan que viene algo.'], master: ['Master', 'El tema entero. Lo que toques acá afecta a todo.'] };
const MEZCLA = {
  toma: { rev: 18 },
  golpes: { vol: 0, rev: 22 }, gtr_quiebre: { limpia: 110, rev: 34, eco: 42 }, stab: { limpia: 180, rev: 35, eco: 35, bombeo: 55, cede: 50 }, lead: { limpia: 150, rev: 30, eco: 30, bombeo: 50, cede: 60 }, coro: { limpia: 200, rev: 45, bombeo: 60, cede: 50 }, sub: { bombeo: 85 },
  kick: { comp: 15, graves: 1.5, agudos: 1, limpia: [0, 90, 7.9, 30, 8, 20] },
  bajo: { vol: [16, -16, 24, -3, 32, -1, 72, 0, 104, -4, 136, 1, 168, -1, 178, -24], filtro: [16, 220, 32, 1400, 56, 2200, 71.9, 2200, 72, 3000, 88, 5000, 104, 5000, 104.1, 700, 112, 700, 136, 4500, 160, 9000, 168, 2500, 178, 220], comp: 30, bombeo: 85 },
  palmas: { vol: [16, -18, 24, -2, 32, 0, 168, 0, 176, -16], rev: 24 },
  platillos: { vol: [0, -34, 8, -16, 16, -6, 32, -2, 72, 1, 104, -1, 136, 2, 168, 0, 184, -26], filtro: [0, 2500, 16, 11000, 24, 20000], rev: 8, bombeo: 15 },
  percus: { vol: [0, -26, 8, -9, 16, -4, 32, -2, 72, 0, 103.9, 0, 104, 3, 112, 3, 136, 1, 168, 0, 180, -4], limpia: [0, 500, 16, 90, 24, 40], rev: 20, eco: [0, 10, 104, 10, 110, 40, 112, 10], comp: 20, bombeo: 20 },
  loop: { vol: [24, -30, 32, -5, 72, -1, 88, -2, 136, 0, 168, -3, 172, -24], bombeo: 45, cede: 30 },
  guitarra: { vol: [8, -34, 16, -13, 24, -6, 32, -2, 55.9, -2, 56, 3, 71.9, 3, 72, 0, 87.9, 0, 88, -3, 96, -1, 144, -3, 160, 0, 168, -2, 176, -14], filtro: [8, 350, 24, 1500, 32, 7000, 48, 18000, 56, 6000, 64, 14000, 72, 20000, 168, 14000, 176, 500], rev: [8, 45, 32, 14, 55.9, 14, 56, 34, 71.9, 40, 72, 10], eco: [8, 20, 32, 8, 56, 16, 72, 6], bombeo: 45, cede: 75, comp: 10 },
  guitarra_dist: { vol: [72, 1, 87.9, 1, 88, -7, 95.9, -7, 96, 0, 136, 1.5, 143.9, 1.5, 144, -6.5, 159.9, -6.5, 160, 2], filtro: [72, 3500, 80, 9000, 88, 14000, 136, 14000], limpia: 130, rev: 12, eco: 10, bombeo: 60, cede: 60 },
  voz: { vol: [32, 0, 56, 1, 72, 1, 88, 1.5, 112, 0, 144, 2], rev: [32, 13, 56, 24, 70, 34, 71.9, 40, 72, 12, 111, 12, 112, 26, 128, 34, 135.9, 60, 136, 12], eco: [32, 14, 56, 22, 71.9, 40, 72, 12, 112, 26, 135.9, 50, 136, 12], comp: 15, medios: 1, agudos: 1, cede: 0 },
  cortes: { rev: 48, eco: 55, bombeo: 30, vol: [72, 0, 104, 2, 112, 0] },
  arpegio: { vol: [24, -28, 40, -5, 56, -4, 64, -2, 71.9, 3, 72, -1, 104, -3, 112, -8, 128, -2, 135.9, 4, 136, 0, 168, -4, 176, -26], filtro: [24, 500, 56, 3000, 56.1, 700, 71.9, 14000, 72, 9000, 104, 9000, 104.1, 1500, 112, 600, 128, 1800, 135.9, 16000, 136, 12000, 168, 9000, 176, 500], limpia: 250, rev: 28, eco: 45, bombeo: 60, cede: 60 },
  sinte: { vol: [72, -5, 96, -5, 136, -3, 160, -2], filtro: [72, 5000, 88, 10000, 136, 14000], limpia: 300, rev: 50, eco: 28, bombeo: 50, cede: 80 },
  colchon: { vol: [24, -32, 40, -5, 55.9, -4, 56, 0, 71.9, 4, 72, 1, 75, -5, 104, -5, 112, 1, 128, 3, 135.9, 5, 136, 2, 139, -4, 168, -5, 176, -32], filtro: [24, 400, 55, 1200, 57, 500, 71.9, 9000, 75, 3500, 111, 1200, 113, 500, 128, 1300, 135.9, 11000, 139, 4500, 168, 2000], limpia: 170, rev: 32, bombeo: 75, cede: 50 },
  piano: { rev: 45, eco: 15, limpia: 200 },
  redoble: { rev: 26, limpia: [64, 120, 71.9, 500, 128, 120, 135.9, 600] },
  efectos: { rev: 30 },
  master: { vol: [0, -2, 32, -1.5, 55.95, -1.5, 56, -11, 64, -10, 71.75, -7, 72, .5, 104, .5, 104.1, -1.5, 111.95, -1.5, 112, -11, 128, -10, 135.75, -6.5, 136, 1, 168, 1, 176, -1], limpia: [56, 20, 64, 30, 71.9, 280, 72, 20, 112, 20, 128, 30, 135.9, 320, 136, 20], comp: 0 } };
// Sonido con el que arranca cada pista, si no es el original
const ARRANCA = { percus: 'techno' };
const ORIG = { kick: 'Club', bajo: 'Taca-taca', palmas: 'Club', percus: 'Tablas', platillos: 'Club', loop: 'House', guitarra_dist: 'Pedal cortado', arpegio: 'Metálico', sinte: 'Metálico', colchon: 'Oscuro' };
const GRUPOS = [['Batería', ['kick', 'palmas', 'platillos', 'percus', 'loop', 'golpes', 'redoble']], ['Guitarras', ['guitarra', 'gtr_quiebre', 'guitarra_dist']], ['Voces', ['voz', 'cortes']], ['Sintes', ['arpegio', 'sinte', 'colchon', 'piano']]];
const neutro = (m = {}) => { const c = {}; for (const k in PARAM) { const v = m[k] ?? PARAM[k][3]; c[k] = Array.isArray(v) ? v.reduce((a, x, i) => (i % 2 ? a[a.length - 1].push(x) : a.push([x]), a), []) : [[0, v]]; } return { c, m: false, s: false, r: { ...VEL } }; };
// ---------- lo que pasa antes de cada drop ----------
// Todo se mide en compases contados desde el drop. largo: cuanto antes se corta la musica. ev: [cuando, fuerza 0 a 3, volumen, semitonos].
// calla: tramos de silencio de verdad, donde hasta la cola de los tambores se apaga. aspira: donde termina el aire que chupa hacia el golpe
const fila = (a, paso, L) => L.map(([f, g, st = 0], i) => [a + i * paso, f, g, st]), PAM = [[-.5, 3, .92, 0], [-.25, 3, 1, 0]];
const TRANS = {
  epica: { n: 'Épica', d: '4 golpes, silencio, 7 que van subiendo, silencio, pam pam y explota.', largo: 3.5, aspira: -1.12, calla: [[-2.45, -2.03], [-1.05, -.53]], ev: [...fila(-3.5, .25, [[1, .8], [1, .85], [1, .9], [2, .95]]), ...fila(-2, .125, [[0, .7], [0, .85], [1, .8, 3], [1, .9, 3], [2, .85, 5], [2, .95, 5], [2, 1, 7]]), ...PAM] },
  tribal: { n: 'Ritual', d: 'Un ritmo de tribu que se llena de a poco, se corta, y pam pam.', largo: 3.5, calla: [[-.7, -.53]], ev: [-3.5, -3.125, -2.75, -2.5, -2.3125, -2.125, -1.9375, -1.75, -1.625, -1.5, -1.375, -1.25, -1.1875, -1.125, -1.0625, -1, -.9375, -.875, -.8125].map((t, i) => [t, t % .5 === 0 ? 2 : i > 7 ? 1 : i % 3 === 0 ? 1 : 0, .62 + .02 * i, [0, 5, 3, 0, 5, 7][i % 6]]).concat(PAM) },
  acelera: { n: 'Se acelera', d: 'Los golpes arrancan separados, se juntan cada vez más y se cortan de golpe.', largo: 3.5, aspira: 0, calla: [[-.36, -.03]], ev: [...fila(-3.5, .25, [[1, .8], [1, .8], [1, .85], [1, .85]]), ...fila(-2.5, .125, [[1, .7], [0, .8], [1, .75], [0, .85], [1, .8, 2], [0, .9, 2], [1, .85, 2], [0, .95, 2]]), ...fila(-1.5, .0625, Array.from({ length: 16 }, (_, i) => [i % 4 ? i > 7 ? 1 : 0 : 2, .55 + .028 * i, i < 8 ? 3 : 5])), [-.5, 3, 1, 0]] },
  marcha: { n: 'Marcha', d: 'Pocos golpes, enormes y separados, cada uno más arriba que el anterior.', largo: 3.5, aspira: 0, calla: [], ev: [...fila(-3.5, .5, [[2, .8], [2, .84], [2, .88, 3], [2, .92, 3], [2, .96, 5], [2, 1, 7]]), ...PAM] },
  vacio: { n: 'Vacío', d: 'Un solo golpe gigante, casi dos segundos sin nada, pam pam.', largo: 2.5, calla: [[-1.5, -.53]], ev: [[-2.5, 3, 1, 0], ...PAM] },
  corta: { n: 'Corta', d: 'Silencio y siete golpes seguidos. Es la que estaba, con los tambores nuevos.', largo: 2.5, calla: [], ev: fila(-1, .125, [[1, .7], [1, .75], [1, .8, 3], [1, .85, 3], [2, .85, 5], [2, .92, 5], [2, 1, 7]]) },
  sin: { n: 'Sin corte', d: 'La música sigue de largo hasta el drop, solo con el boom.', largo: 0, calla: [], ev: [] } };
const dropsDe = E => Object.keys(E.tr).map(Number).sort((a, b) => a - b);
const tramoTr = () => ({ 72: { t: 'epica', s: 'tribu', g: 'no', r: 'militar' }, 136: { t: 'sin', s: 'tribu', g: 'no', r: 'militar' } });
const CORTES_VIEJOS = [[69.5, 70], [70, 72]];                    // el silencio fijo de la version anterior: lo reemplaza "Antes del drop"
const estadoInicial = INFO => completar({ v: 1, bpm: 124, tono: 0, sc: true, p: { master: neutro(MEZCLA.master) } }, INFO);
// q: pistas quitadas. ex: canales agregados. tr: que pasa antes de cada drop. Una mezcla guardada con una version anterior sigue sirviendo: se le agrega lo que no tenia
function completar(E, INFO) {
  const orden = INFO.orden; E.len ??= INFO.compases; E.sec ??= INFO.secciones.map(x => [...x]); E.ver ??= 'oficial';
  E.q ??= ['percus']; E.ex ??= []; E.cortes ??= []; E.gr ??= [];
  if (!E.tr) {
    E.tr = tramoTr(); E.cortes = E.cortes.filter(c => !CORTES_VIEJOS.some(([a, b]) => c.a === a && c.b === b)); delete E.p.golpes;      // tambores nuevos: el ajuste de los viejos no les sirve
    const c = E.p.colchon?.c, corre = (k, de, a) => { const p = c?.[k]?.find(q => q[0] === de); if (p && !c[k].some(q => q[0] > de && q[0] <= a)) { p[0] = a; return p; } };
    if (c) { for (const [de, a] of [[72, 75], [136, 139]]) { const i = c.vol.findIndex(q => q[0] === de), v0 = c.vol[i - 1]?.[1]; if (corre('vol', de, a) && v0 !== undefined) c.vol.splice(i, 0, [de, v0 - 3]); corre('filtro', de, a); } }   // el colchon ya no se cierra de golpe al entrar el drop
  }
  for (const id of orden) E.p[id] ??= neutro(MEZCLA[id]); for (const x of E.gr) E.p[x.id] ??= neutro();
  for (const id in E.p) { const p = E.p[id]; for (const k in PARAM) p.c[k] ??= [[0, PARAM[k][3]]]; p.r = { ...VEL, ...p.r }; p.v ??= ARRANCA[id] ?? 'orig'; if (p.de === 'toma') p.notas ??= []; }
  return E;
}
