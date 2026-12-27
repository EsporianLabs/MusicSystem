// Arma las versiones del tema a partir de la oficial (oficial.json) y las deja en la mesa.
//   node remix/versiones.js "CARPETA/mesa/pistas.json" "CARPETA/mesa/versiones.json"
const fs = require('fs'), vm = require('vm'), path = require('path');
const lee = f => fs.readFileSync(path.join(__dirname, f), 'utf8'), INFO = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const api = vm.runInThisContext(`(() => { const window = {}, navigator = {}; ${['mezcla', 'motor', 'estructura'].map(f => lee(`mesa/${f}.js`)).join('\n')}; return { completar, neutro, MEZCLA, PARAM, reordenar, vaciarTramo, unirClips, clipsDe, cortarClips }; })()`);
const oficial = () => api.completar(JSON.parse(lee('oficial.json')), INFO);
const lista = v => Array.isArray(v) ? v.reduce((a, x, i) => (i % 2 ? a.at(-1).push(x) : a.push([x]), a), []) : [[0, v]];

function version(id, bpm, tono, armar, partes, despues) {
  const E = oficial(); E.ver = id; E.bpm = bpm; E.tono = tono; delete E.t; let n = 0;
  const T = {
    E, pone(f, v, m = {}) {                                        // usa el sonido v en la pista f; lo que no se dice queda como en la mezcla de base, no como en la oficial
      if (!INFO.orden.includes(f)) { const c = 'c' + ++n; E.ex.push(c); E.p[c] = { ...api.neutro({ ...api.MEZCLA[f], ...m }), de: f, v }; return c; }
      E.q = E.q.filter(x => x !== f); E.p[f] = { ...api.neutro({ ...api.MEZCLA[f], ...m }), v }; return f; },
    otra(f, v, m, d = 0) { const c = 'c' + ++n; E.ex.push(c); E.p[c] = { ...api.neutro({ ...api.MEZCLA[f], ...m }), de: f, v, d }; return c; },
    saca(...L) { for (const f of L) if (!E.q.includes(f)) E.q.push(f); },
    ajusta(f, m) { for (const k in m) E.p[f].c[k] = lista(m[k]); },
    copia(f, de, largo, a, veces = 1) { for (let i = 0; i < veces; i++) { const q = api.cortarClips([[0, INFO.compases, 0]], de, de + largo), en = a + i * largo; api.vaciarTramo(E, f, en, en + largo); E.p[f].clips = api.unirClips([...E.p[f].clips, ...q.map(([t, l, s]) => [t + en, l, s])]); } },
    calla(f, a, b) { api.vaciarTramo(E, f, a, b); } };
  armar(T); api.reordenar(E, partes); despues?.(T);                 // despues: para que la voz no arranque a mitad de una palabra en las uniones
  for (const p of Object.values(E.p)) for (const k in p.c) p.c[k] = p.c[k].map(([b, v]) => [+b.toFixed(3), +v.toFixed(3)]); return api.completar(E, INFO);
}
const VERS = { oficial: { n: 'Oficial', d: 'Tu mezcla, tal cual la dejaste.', e: oficial() } };

// 1. Indie dance de banda: sin gran bajon, el groove no para nunca
VERS.terraza = { n: '1. Terraza', d: 'Indie dance, tipo Juan Hansen. Bajo de banda, hats disco y la guitarra adelante. 120 BPM.', e: version('terraza', 120, 0, T => {
  T.pone('kick', 'galopado', { vol: -1, limpia: [8, 60, 15.9, 30, 16, 20, 63.9, 20, 64, 150, 68.4, 260, 68.5, 20, 127.9, 20, 128, 120, 135.8, 280, 135.9, 20] }); T.copia('kick', 40, 7, 56); T.copia('kick', 40, 5, 63); T.copia('kick', 32, 8, 112, 3);
  T.pone('bajo', 'dedo', { vol: [16, -8, 24, 1, 72, 2, 168, 1, 180, -20], filtro: [16, 500, 32, 6000, 64, 6000, 68, 900, 72, 9000, 119, 9000, 120, 700, 135.9, 5000, 136, 12000, 168, 9000, 178, 300], comp: 35, bombeo: 55, cede: 0 }); T.copia('bajo', 72, 8, 56); T.copia('bajo', 104, 8, 120, 2);
  T.pone('palmas', '909', { vol: [16, -14, 24, -3, 168, -2, 176, -16], rev: 14 }); T.copia('palmas', 40, 8, 56); T.copia('palmas', 32, 8, 120);
  T.pone('platillos', 'disco', { vol: [0, -30, 8, -20, 16, -9, 32, -5, 72, -3, 168, -4, 184, -26], bombeo: 20, rev: 6 }); T.copia('platillos', 40, 8, 56); T.copia('platillos', 32, 8, 120);
  T.pone('percus', 'indie', { vol: [0, -10, 16, -5, 104, -1, 112, -3, 168, -4, 180, -8], rev: 14, comp: 20, bombeo: 15 }); T.copia('percus', 40, 8, 56); T.copia('percus', 32, 8, 112, 2);
  T.pone('loop', 'banda', { vol: [16, -14, 24, -5, 72, -3, 168, -5, 176, -24], bombeo: 35 });
  T.pone('guitarra', 'orig', { vol: [8, -14, 16, -3, 32, 0, 88, -1, 168, 0, 176, -10], filtro: [8, 700, 16, 8000, 24, 20000, 170, 14000, 178, 700], rev: 12, eco: 10, bombeo: 30, cede: 45, comp: 20 });
  T.otra('guitarra', 'tijera', { vol: [24, -20, 32, -8, 72, -4, 168, -6, 176, -24], limpia: 350, rev: 20, eco: 30, bombeo: 40, cede: 50 });
  T.pone('voz', 'orig', { vol: 1.5, rev: 12, eco: 14, comp: 25, agudos: 1 }); T.pone('cortes', 'orig', { vol: -2 });
  T.pone('stab', 'noche', { vol: [72, -6, 88, -9, 104, -30, 136, -6, 144, -9, 168, -8], limpia: 220, rev: 22, bombeo: 55, cede: 60 });
  T.pone('colchon', 'orig', { vol: [24, -30, 40, -12, 64, -8, 72, -14, 112, -9, 136, -14, 168, -30], limpia: 220, bombeo: 60, cede: 50 });
  T.ajusta('efectos', { vol: -13 }); T.ajusta('golpes', { vol: -4, filtro: 20000, limpia: 60, graves: 0, dist: 0, eco: 0 });
  T.ajusta('master', { vol: [0, -1, 63.9, -.5, 64, -3, 71.9, -2, 72, 1, 111.9, .5, 112, -2, 135.9, -2, 136, 1, 168, 1, 184, 0], limpia: 20 });
  T.saca('guitarra_dist', 'arpegio', 'sinte', 'piano'); T.E.tr = { 72: { t: 'corta', s: 'seco', g: 'eco', r: 'palmas' }, 136: { t: 'sin', s: 'seco', g: 'no', r: 'palmas' } };
}, [[8, 184]]) };

// 2. Afterlife: bajo que respira, himno y un bajon enorme
VERS.eclipse = { n: '2. Eclipse', d: 'Melodic techno, tipo Afterlife. Bajo de notas largas, coro y un lead que es un himno. 122 BPM, un tono abajo.', e: version('eclipse', 122, -2, T => {
  T.pone('kick', 'profundo', { vol: 0, graves: -2, agudos: 2 });
  T.pone('bajo', 'pulso', { vol: [16, -14, 24, -3, 72, 0, 104, -4, 136, 1, 168, -1, 178, -24], filtro: [16, 220, 32, 900, 56, 1600, 72, 4000, 104, 6000, 136, 9000, 168, 2500, 178, 220], comp: 30, bombeo: 75 });
  T.pone('palmas', 'grandes', { vol: [16, -18, 24, -6, 72, -2, 168, -3, 176, -16], rev: 40 }); T.pone('platillos', 'cerrados', { vol: [0, -34, 16, -14, 32, -8, 72, -4, 168, -6, 184, -26], bombeo: 40 });
  T.pone('percus', 'minima', { vol: [0, -12, 16, -8, 72, -6, 168, -8, 180, -14], rev: 35, eco: 20 });
  T.pone('guitarra', 'orig', { vol: [8, -30, 24, -12, 32, -9, 55.9, -9, 56, 1, 71.9, 2, 72, -14, 136, -16, 168, -6, 178, -14], filtro: [8, 400, 32, 2500, 56, 5000, 71, 14000, 72, 3000, 168, 5000, 178, 500], rev: 55, eco: 35, bombeo: 55, cede: 70 });
  T.pone('voz', 'orig', { vol: [32, 0, 56, 1, 88, 1, 112, 0, 144, 1.5], rev: [32, 26, 56, 40, 71.9, 50, 72, 24, 112, 42, 135.9, 65, 136, 24], eco: [32, 22, 71.9, 45, 72, 18, 135.9, 50, 136, 18], comp: 20 });
  T.pone('arpegio', 'gotas', { vol: [24, -20, 40, -5, 56, -1, 71.9, 0, 72, -2, 104, -2, 128, -1, 136, -2, 168, -1, 176, -20], limpia: 300, rev: 50, eco: 55, bombeo: 40, cede: 50 });
  T.pone('colchon', 'cuerdas', { rev: 45 }); T.ajusta('colchon', { vol: [16, -34, 32, -9, 55.9, -6, 56, 0, 71.9, 4, 72, -2, 104, -5, 112, 1, 135.9, 5, 136, -1, 168, -4, 178, -32] });
  T.pone('lead', 'himno', { vol: [72, 4, 104, 4, 136, 5, 168, 4], filtro: [72, 6000, 80, 14000, 136, 20000], rev: 45, eco: 35, bombeo: 55 }); T.pone('coro', 'etereo', { vol: [32, -26, 56, -8, 72, -1, 104, -10, 128, -5, 136, 0, 168, -8, 178, -34] }); T.pone('sub', 'grave', { vol: -15 });
  T.pone('cortes', 'orig', { vol: -6, rev: 60, eco: 60 }); T.ajusta('golpes', { vol: 0, filtro: 20000, limpia: 30, graves: 0, dist: 0, eco: 0, rev: 40 }); T.ajusta('efectos', { vol: -5 });
  T.ajusta('master', { vol: [0, -2, 32, -1.5, 55.95, -1.5, 56, -7, 71.75, -4, 72, 1, 104, 1, 111.95, -1.5, 112, -7, 135.75, -4, 136, 1.5, 168, 1, 176, -1] });
  T.saca('loop', 'guitarra_dist', 'sinte'); T.E.tr = { 72: { t: 'epica', s: 'taiko', g: 'lejos', r: 'toms' }, 136: { t: 'vacio', s: 'cine', g: 'no', r: 'toms' } };
}, [[0, 16], [24, 88], [72, 104], [112, 144], [136, 184]], T => { T.calla('voz', 79.5, 80); T.calla('voz', 143.5, 144); T.copia('voz', 111.8, .2, 111.8); }) };

// 3. Mind Against: casi sin voz ni acordes, una rueda de tres contra cuatro
VERS.hipnosis = { n: '3. Hipnosis', d: 'Hipnótica, tipo Mind Against. Bajo y arpegio de tres contra cuatro, tambores de tribu y la voz hecha percusión. 124 BPM.', e: version('hipnosis', 124, -2, T => {
  T.pone('kick', 'seco', { vol: .5, limpia: [0, 110, 7.9, 40, 8, 20] });
  T.pone('bajo', 'trenza', { vol: [0, -12, 16, 0, 104, -3, 111, 0, 136, 1, 172, 0, 182, -24], filtro: [0, 180, 16, 420, 48, 1300, 71.9, 900, 72, 2600, 96, 5000, 104, 700, 136, 6500, 160, 9000, 180, 200], comp: 25, bombeo: 60 }); T.copia('bajo', 16, 8, 8, 6); T.copia('bajo', 16, 8, 72, 5); T.copia('bajo', 16, 8, 136, 6);
  T.pone('percus', 'tribu', { vol: [0, -3, 32, -2, 72, 0, 104, 2, 112, 0, 180, -3], limpia: [0, 180, 16, 60], rev: 24, eco: [0, 12, 104, 12, 111, 45, 112, 12], comp: 25, bombeo: 25 });
  T.pone('platillos', 'ride', { vol: [0, -34, 32, -18, 72, -8, 136, -6, 168, -9, 184, -30], bombeo: 45 }); T.pone('palmas', 'chasquido', { vol: [24, -20, 48, -8, 168, -7, 176, -20], rev: 45, eco: 25 });
  T.pone('arpegio', 'trenza', { vol: [24, -26, 48, -7, 71.9, 0, 72, -2, 104, -6, 112, -7, 135.9, 1, 136, -1, 168, -3, 178, -28], filtro: [24, 300, 48, 900, 71.9, 9000, 72, 3500, 96, 8000, 104, 900, 112, 500, 135.9, 14000, 136, 9000, 178, 300], fas: 35, rev: 35, eco: 45, bombeo: 55 });
  T.pone('lead', 'hipnotico', { vol: [72, -2, 96, 0, 136, 1], rev: 40, eco: 45 }); T.pone('colchon', 'pedal', { vol: [24, -26, 48, -8, 71.9, 0, 72, -7, 104, -8, 112, 0, 135.9, 3, 136, -6, 168, -8, 178, -34], rev: 45, bombeo: 80 }); T.pone('sub', 'grave', { vol: -9 });
  T.pone('voz', 'orig', { vol: [56, -4, 69.6, -2, 112, -3, 135.9, -1], filtro: [56, 1800, 69, 9000, 112, 1500, 135, 10000], limpia: 250, rev: 75, eco: 60 }); T.calla('voz', 0, 55.66); T.calla('voz', 72, 111.8); T.calla('voz', 136, 184); T.pone('cortes', 'ritmico', { vol: [72, 2, 104, 4, 112, 2], rev: 30, eco: 40, bombeo: 25 });
  T.pone('guitarra', 'tijera', { vol: [8, -30, 24, -14, 56, -8, 71.9, -4, 72, -13, 168, -12, 178, -30], filtro: [8, 400, 56, 1500, 71.9, 8000, 72, 2500], rev: 40, eco: 50, bombeo: 50 });
  T.ajusta('golpes', { vol: 0, filtro: 20000, limpia: 30, graves: 0, dist: 0, eco: 0 });
  T.ajusta('master', { vol: [0, -1.5, 55.95, -1, 56, -6, 71.75, -3.5, 72, 1, 104, 1, 111.95, 0, 112, -6, 135.75, -3.5, 136, 1.5, 168, 1, 176, -1] });
  T.saca('loop', 'guitarra_dist', 'sinte', 'piano'); T.E.tr = { 72: { t: 'tribal', s: 'tribu', g: 'no', r: 'no' }, 136: { t: 'tribal', s: 'tribu', g: 'no', r: 'toms' } };
}, [[0, 32], [40, 88], [72, 88], [96, 144], [136, 144], [160, 184]]) };

// 4. Tale of Us: el bombo se parte, ritmo de breaks, piano y monjes
VERS.quebrada = { n: '4. Quebrada', d: 'Oscura y rota, tipo Tale of Us. El bombo deja de ser parejo: ritmo de breaks, monjes y una sirena. 120 BPM, tono y medio abajo.', e: version('quebrada', 120, -3, T => {
  T.pone('kick', 'quebrado', { vol: 0, graves: -2, agudos: 2, limpia: [0, 110, 7.9, 40, 8, 20] }); T.pone('palmas', 'quebrada', { vol: [16, -5, 32, 1, 168, 2, 180, -9], rev: 26 }); T.pone('percus', 'quiebres', { vol: [0, -13, 16, -2, 72, 2, 168, 0, 182, -11], filtro: [0, 1500, 16, 9000, 32, 20000], rev: 20, eco: 8, comp: 35 });
  T.pone('bajo', 'reese', { vol: [16, -14, 24, -3, 72, 0, 104, -2, 136, 1, 168, -1, 178, -24], filtro: [16, 160, 32, 480, 56, 900, 72, 2600, 88, 1700, 104, 500, 136, 3400, 168, 1300, 178, 160], comp: 30, bombeo: 70, dist: 18 });
  T.pone('guitarra', 'orig', { vol: [8, -26, 32, -11, 55.9, -11, 56, -2, 71.9, 1, 72, -9, 168, -8, 178, -18], filtro: [8, 350, 32, 1800, 56, 3500, 71.9, 9000, 72, 3000, 176, 500], rev: 65, eco: 55, bombeo: 30, cede: 70 });
  T.pone('voz', 'orig', { vol: [32, 0, 56, 1, 112, 0, 144, 1.5], agudos: -3, rev: [32, 34, 56, 55, 72, 34, 112, 55, 136, 32], eco: 30, comp: 20 }); T.pone('cortes', 'orig', { vol: -3, rev: 60, eco: 65 });
  T.pone('coro', 'monjes', { vol: [32, -26, 48, -12, 56, -5, 71.9, 0, 72, 0, 104, -5, 112, -4, 135.9, 1, 136, 1, 168, -8, 180, -34], bombeo: 55 }); T.pone('lead', 'lamento', { vol: [72, 3, 104, 1, 136, 4], rev: 55, eco: 45, bombeo: 40 });
  T.pone('colchon', 'orig', { vol: [24, -30, 40, -8, 56, -1, 71.9, 3, 72, -5, 112, 0, 135.9, 4, 136, -5, 168, -7, 176, -34], filtro: [24, 300, 56, 900, 71.9, 4000, 72, 1500, 112, 700, 135.9, 5000, 136, 2000], rev: 45, bombeo: 65 }); T.pone('piano', 'orig', { vol: 4, rev: 65, eco: 35 }); T.pone('sub', 'grave', { vol: -15 });
  T.ajusta('golpes', { vol: 1, filtro: 20000, limpia: 25, graves: 1, dist: 0, eco: 0, rev: 45 }); T.ajusta('efectos', { vol: -7 });
  T.ajusta('master', { vol: [0, -1.5, 55.95, -1, 56, -7, 71.75, -4, 72, 1, 111.95, 0, 112, -7, 135.75, -4, 136, 1.5, 168, 1, 176, -1] });
  T.saca('loop', 'guitarra_dist', 'sinte', 'arpegio', 'platillos'); T.E.tr = { 72: { t: 'vacio', s: 'cine', g: 'no', r: 'militar' }, 136: { t: 'epica', s: 'cine', g: 'reves', r: 'militar' } };
}, [[0, 8], [16, 104], [112, 184]], T => T.copia('voz', 111.8, .2, 95.8)) };

// 5. La mas oscura: industrial, sin melodia, la voz una octava abajo
VERS.sotano = { n: '5. Sótano', d: 'La más oscura: techno de galpón. Bombo saturado, metal, bajo que incomoda y la voz una octava abajo. 130 BPM.', e: version('sotano', 130, -3, T => {
  T.pone('kick', 'martillo', { vol: 0, graves: -3.5, agudos: 2, limpia: [0, 60, 7.9, 30, 8, 20] });
  T.pone('bajo', 'sotano', { vol: [8, -14, 16, -3, 72, 0, 104, -2, 136, .5, 172, 0, 182, -24], filtro: [8, 160, 24, 500, 48, 1000, 72, 2200, 96, 4500, 104, 900, 136, 5000, 160, 9000, 182, 160], comp: 35, bombeo: 70 }); T.copia('bajo', 16, 8, 8, 6); T.copia('bajo', 16, 8, 72, 5); T.copia('bajo', 16, 8, 136, 6);
  T.pone('percus', 'fabrica', { vol: [0, -3, 16, 0, 72, 4, 104, 5, 112, 2, 180, -1], rev: 30, eco: 18, dist: 20, comp: 20, bombeo: 35 }); T.pone('palmas', 'mitad', { vol: [16, -8, 48, -2, 168, -1, 180, -12], rev: 40 });
  T.pone('platillos', '909', { vol: [16, -34, 32, -16, 72, -5, 136, -4, 168, -7, 184, -28], filtro: 9000, bombeo: 50 });
  T.pone('guitarra', 'octava', { vol: [8, -34, 48, -12, 56, -1, 71.9, 3, 72, -40, 136, -40, 168, -40], filtro: [48, 600, 56, 1500, 71.9, 5000], rev: 55, eco: 35, dist: 25 }); T.pone('guitarra_dist', 'octava', { vol: [72, -2, 96, 0, 136, 0, 160, 1.5], filtro: [72, 1800, 96, 4500, 136, 3500, 160, 8000], limpia: 160, rev: 18, bombeo: 85, dist: 30 });
  T.pone('voz', 'sombra', { vol: [32, 1, 56, 2], rev: 45, eco: 35, comp: 30, dist: 15 }); T.calla('voz', 80, 100); T.pone('cortes', 'ritmico', { vol: -1, filtro: 3500, rev: 45, eco: 45, dist: 25 });
  T.pone('arpegio', 'acido', { vol: [48, -30, 72, -5, 88, -2, 104, -9, 136, -2, 168, -5, 178, -30], filtro: [48, 300, 72, 1200, 96, 4000, 104, 700, 136, 2500, 160, 7000, 178, 300], rev: 25, eco: 35, bombeo: 60, dist: 30 });
  T.pone('coro', 'monjes', { vol: [16, -30, 48, -10, 56, -3, 71.9, 1, 72, -7, 112, -4, 135.9, 1, 136, -6, 168, -9, 182, -34], filtro: [16, 600, 56, 1500, 71.9, 5000, 72, 1800], bombeo: 75 }); T.pone('colchon', 'pedal', { vol: [8, -30, 24, -8, 56, 1, 71.9, 3, 72, -6, 128, 0, 135.9, 3, 136, -6, 168, -8, 180, -34], rev: 40, bombeo: 85 });
  T.ajusta('golpes', { vol: 1, filtro: 20000, limpia: 25, graves: 2, dist: 30, eco: 0, rev: 45 }); T.ajusta('efectos', { vol: -8 });
  T.ajusta('master', { vol: [0, -1, 55.95, -.5, 56, -6, 71.75, -3, 72, 1, 111.95, .5, 128, -6, 135.75, -3, 136, 1.5, 168, 1, 176, 0] });
  T.saca('loop', 'sinte', 'piano'); T.E.tr = { 72: { t: 'marcha', s: 'oscuro', g: 'grave', r: 'no' }, 136: { t: 'vacio', s: 'oscuro', g: 'no', r: 'militar' } };
}, [[0, 32], [48, 112], [128, 184]], T => { T.copia('voz', 47.66, .34, 31.66); T.copia('voz', 127.2, .8, 95.2); }) };

fs.writeFileSync(process.argv[3], JSON.stringify(VERS)); for (const [k, v] of Object.entries(VERS)) console.log(k, v.e.len, 'compases', (v.e.len * 240 / v.e.bpm / 60).toFixed(2), 'min', JSON.stringify(v.e.tr), v.e.sec.map(s => s[0] + s[1]).join(' '));
