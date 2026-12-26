// Mezcla de partida de Love Me. Cada numero suelto es un valor fijo; cada lista es una curva [compas, valor, compas, valor...]
const NOMBRES = {
  kick: ['Kick', 'El bombo. Es el que manda: el resto se acomoda a él.'], bajo: ['Rolling bass', 'Semicorcheas de sierra que ruedan entre bombo y bombo.'], palmas: ['Palmas', 'Marcan el segundo y cuarto golpe.'],
  platillos: ['Platillos', 'Hi-hats y ride. El abierto cae entre bombo y bombo.'], percus: ['Percusión', 'Toms, shaker y un rim que marca el pulso de la voz: une los dos tempos.'], loop: ['Loop house', 'Loops de batería reales, sin su bombo, para que no suene a máquina.'],
  voz: ['Voz', 'JMSN, separado y sin cambiar el tono.'], banda: ['Banda original', 'Lo que tocaba detrás en el tema original. Arranca quitada: trae su propia batería.'], muro: ['Muro de sierras', 'Acordes anchos que abren solo en los drops.'],
  lead: ['Lead', 'La melodía del drop final. No suena cuando canta la voz.'], arpegio: ['Arpegio', 'Acentúa cada tres semicorcheas, que es la corchea de la voz.'], colchon: ['Colchón', 'Acordes largos y oscuros que dan profundidad.'],
  coro: ['Coro', 'Voces sintéticas largas, de fondo.'], piano: ['Piano', 'Acompaña cuando la voz queda sola.'], golpes: ['Golpes', 'Los siete golpes antes del drop final, y los booms.'], redoble: ['Redoble', 'Se acelera antes de los drops.'],
  efectos: ['Efectos', 'Barridos, platillos al revés e impactos: avisan que viene algo.'], master: ['Master', 'El tema entero. Lo que toques acá afecta a todo.'] };
const MEZCLA = {
  kick: { vol: -1, comp: 15, graves: 0, agudos: 2, limpia: [0, 90, 7.9, 30, 8, 20, 217.9, 20, 234, 90] },
  bajo: { vol: [16, -16, 31, -6, 38, -4, 62, -4, 78, -4, 90, -2, 112, -2, 114, -4, 136, -12, 146.4, -4, 148, -1.5, 178, -0.5, 202, -2, 226, -22], filtro: [16, 220, 31, 900, 38, 900, 56, 2200, 61.9, 2600, 62, 900, 78, 1100, 89.9, 3500, 90, 4000, 113, 4000, 114, 1000, 122, 1000, 136, 200, 146.5, 1600, 148, 5000, 178, 9000, 202, 6000, 226, 220], comp: 30, bombeo: 85, cede: 20 },
  palmas: { vol: [16, -13.5, 24, -0.5, 38, -0.5, 61.9, 0.9, 62, -3.1, 89.8, -1.5, 89.9, 2.5, 90, 2.5, 202, 2.5, 228, -11.5], rev: 24 },
  platillos: { vol: [0, -30, 8, -12, 16, -3, 38, -1, 61.9, -2, 62, -3.5, 78, -1.5, 89.8, 2.4, 89.9, 4, 90, 4, 113, 4, 114, -1, 148, 5, 178, 6, 202, 3, 232, -20], filtro: [0, 2500, 16, 11000, 24, 20000, 218, 20000, 234, 3000], rev: 8, bombeo: 15 },
  percus: { vol: [0, -18, 8, -7, 16, -2, 38, 0, 90, 1, 202, 1, 234, -6], rev: 20, eco: 10, comp: 20, bombeo: 20, cede: 20 },
  loop: { vol: [24, -23, 32, -5, 44, -4, 61.9, -3.5, 62, -7.5, 78, -7, 89.8, -2.1, 89.9, 2, 90, 2, 113, 2, 114, -3, 148, 3, 178, 4, 202, -1, 218, -21], bombeo: 45, cede: 30 },
  voz: { vol: [32, -0.5, 38, -0.5, 60, 2.5, 61.9, 2.5, 62, 4.5, 77.9, 4.5, 77.9, 4.5, 78, 7, 89.8, 5, 89.9, 0.5, 90, 0.5, 113, 0.5, 114, 2.5, 122, 0, 146, 0, 148, 1, 171.9, 1, 173, -2.5], rev: [32, 32, 37.9, 32, 38, 15, 112.4, 15, 112.5, 32, 114, 16, 121.9, 16, 122, 36, 136, 30, 146.4, 26, 146.5, 40, 148, 14, 171.9, 14, 172, 38], eco: [32, 18, 38, 9, 112.4, 9, 112.5, 34, 114, 14, 122, 24, 146.4, 20, 146.5, 38, 148, 9, 171.9, 9, 172, 26], cede: 0 },
  banda: { vol: -6, cede: 40, bombeo: 60 },
  muro: { vol: [90, -2.5, 112, -1.5, 148, -0.5, 172, 0.5, 178, 4, 202, 4], filtro: [90, 1200, 112, 5000, 148, 3500, 172, 9000, 178, 13000], limpia: 170, rev: 22, bombeo: 72, cede: 70 },
  lead: { limpia: 180, rev: 34, eco: 30, bombeo: 45, vol: [178, 2.5, 190, 4], agudos: 2 },
  arpegio: { vol: [24, -21.5, 32, -6.5, 38, -11.5, 56, -1.5, 61.9, 0.5, 62, -9.5, 77.9, -6.5, 78, -10.5, 89.8, -2.6, 89.9, 1.5, 90, -0.5, 113, -0.5, 114, -8.5, 130, -11.5, 146.4, 3.5, 148, -0.5, 172, -7.5, 178, 1.5, 202, 0.5, 230, -21.5], filtro: [24, 500, 32, 1500, 38, 600, 56, 3500, 61.9, 5000, 62, 900, 78, 900, 89.9, 9000, 90, 6000, 113, 6000, 114, 1200, 130, 500, 146.4, 14000, 148, 7000, 172, 1500, 178, 12000, 202, 9000, 230, 500], limpia: 250, rev: 28, eco: 40, bombeo: 60, cede: 65 },
  colchon: { vol: [16, -28.5, 32, -4.5, 90, -4.5, 122, -0.5, 146.4, 2.5, 148, -3.5, 172, -0.5, 178, -1.5, 202, -2.5, 234, -24.5], filtro: [16, 400, 32, 1000, 56, 1500, 62, 800, 78, 900, 89.9, 5000, 90, 2500, 122, 700, 136, 1200, 146.4, 9000, 148, 3500, 172, 900, 178, 7000, 202, 3000, 234, 300], limpia: 170, rev: 32, bombeo: 75, cede: 55 },
  coro: { limpia: 220, rev: 45, bombeo: 55, cede: 60, vol: [56, -6, 77.9, -7.8, 78, -14.8, 89.8, -15.7, 89.9, -8.7, 130, -12, 146, 0, 160, -4, 178, 0] },
  piano: { rev: 42, eco: 14, limpia: 140, cede: 25 }, golpes: { vol: 3, rev: 34, eco: 10 }, redoble: { vol: [84, -5, 90, -5, 138, 0], rev: 26, limpia: [84, 120, 89.5, 500, 138, 120, 146.4, 600] }, efectos: { rev: 28, cede: 25 },
  master: { vol: [0, -2, 38, -.5, 89.9, -.5, 90, 1.2, 113, 1.2, 114, 0, 122, -3, 136, -3, 146, -1, 148, 1.8, 171.9, 1.8, 172, -2, 177.9, -2, 178, 3, 201.9, 3.5, 202, 1, 234, 0], limpia: [84, 20, 89.9, 170, 90, 20, 140, 20, 146.4, 260, 146.5, 20], comp: 0 } };
const ARRANCA = {};
const ORIG = { kick: 'Club', bajo: 'Taca-taca', percus: 'Techno', arpegio: 'Pluck cálido', lead: 'Ancho', colchon: 'Oscuro' };
const GRUPOS = [['Batería', ['kick', 'palmas', 'platillos', 'percus', 'loop', 'golpes', 'redoble']], ['Voces', ['voz', 'coro']], ['Sintes', ['muro', 'lead', 'arpegio', 'colchon', 'piano']]];
const neutro = (m = {}) => { const c = {}; for (const k in PARAM) { const v = m[k] ?? PARAM[k][3]; c[k] = Array.isArray(v) ? v.reduce((a, x, i) => (i % 2 ? a[a.length - 1].push(x) : a.push([x]), a), []) : [[0, v]]; } return { c, m: false, s: false, r: { ...VEL } }; };
const CORTES = [{ a: 112.5, b: 114, deja: ['voz', 'efectos'], eco: true }, { a: 146.5, b: 148, deja: ['voz'], eco: true }];      // la voz sola, como en el original
const estadoInicial = orden => completar({ v: 1, bpm: 125, tono: 0, sc: true, p: { master: neutro(MEZCLA.master) } }, orden);
function completar(E, orden) {
  E.q ??= ['banda']; E.ex ??= []; E.cortes ??= JSON.parse(JSON.stringify(CORTES)); E.gr ??= [];
  for (const id of orden) E.p[id] ??= neutro(MEZCLA[id]); for (const x of E.gr) E.p[x.id] ??= neutro();
  for (const id in E.p) { const p = E.p[id]; for (const k in PARAM) p.c[k] ??= [[0, PARAM[k][3]]]; p.r = { ...VEL, ...p.r }; p.v ??= ARRANCA[id] ?? 'orig'; }
  return E;
}
