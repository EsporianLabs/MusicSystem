/* Love Me (JMSN): tres versiones armadas dentro de Sónico. La voz es audio, sin tocar el tono; todo lo demás son notas y sonidos de la librería, editables.
   Se carga después de epicas.js, que trae las ayudas (golpe, repartir, dB, curvaDe, bombeoAuto, marcar, cerrarTema).
   Un pulso de la voz dura un pulso y medio del club: 4 compases de la canción original entran en 6 de acá. */

const LOVE_ME = (() => {
/* ---------- armonía del original: vuelta de 6 compases en el gancho y el estribillo, pedal de Si bemol en verso y puente ---------- */
const VUELTA = [[0, 30], [6, 29], [18, 34], [19.5, 36], [21, 37], [22.5, 39]];                          // [pulso, bajo]: Solb, Fa, y sube Sib Do Reb Mib
const ACO = { 30: [54, 58, 61, 65], 29: [53, 58, 60, 63], 34: [53, 58, 61, 65], 36: [55, 58, 60, 63], 37: [53, 56, 61, 65], 39: [55, 58, 61, 63] };
const PEDAL = [[53, 58, 61, 65], [53, 58, 60, 65], [53, 56, 58, 65], [53, 58, 60, 63]];                 // sobre el pedal, una voz se mueve cada 2 compases
/** Tramos de acorde [pulso, largo, bajo, notas] entre dos compases. f dice si es 'v' (vuelta) o 'p' (pedal). */
function acordes(a, z, f = 'v') {
  const R = []; if (f == 'p') { for (let b = a; b < z; b += 2) R.push([b * 4, Math.min(2, z - b) * 4, 34, PEDAL[(b - a) / 2 % 4]]); return R; }
  for (let b = a * 4; b < z * 4; b += 24) VUELTA.forEach(([t, r], i) => { const l = (VUELTA[i + 1]?.[0] ?? 24) - t; if (b + t < z * 4) R.push([b + t, Math.min(l, z * 4 - b - t), r, ACO[r]]); }); return R;
}
const acordeEn = (A, t) => A.findLast(x => x[0] <= t + 1e-6) || A[0];

/* ---------- armador ---------- */
function armador(nombre, bpm) {
  P = proyectoVacio(nombre, bpm); P.tono = 10; P.escala = 'menor'; const T = {}, G = {}, L = [];
  const X = {
    T, G,
    grupo(k, n, color) { G[k] = nuevaPista('grupo', n, { color, vol: dbFader(0) }); L.push(G[k]); },
    notas(k, g, n, inst, o = {}) { const p = T[k] = nuevaPista('notas', n, { inst: { ...inst, p: { ...inst.p, ...o.p } }, vol: dbFader(o.vol ?? -8), envA: dbFader(o.rev ?? -60), envB: dbFader(o.eco ?? -60), pan: o.pan || 0, fx: o.fx || [], color: G[g].color, grupo: G[g].id }); L.push(p); return p; },
    audio(k, g, n, o = {}) { const p = T[k] = nuevaPista('audio', n, { vol: dbFader(o.vol ?? -8), envA: dbFader(o.rev ?? -60), envB: dbFader(o.eco ?? -60), pan: o.pan || 0, fx: o.fx || [], color: G[g].color, grupo: G[g].id }); L.push(p); return p; },
    /** Notas sueltas [pulso, largo, nota, fuerza] con el pulso contado desde el principio del tema. */
    clip(k, n, a, z, N) { const Q = N.filter(q => q[0] >= a * 4 - 1e-6 && q[0] < z * 4 - 1e-6).map(q => [+(q[0] - a * 4).toFixed(4), Math.min(q[1], z * 4 - q[0]), q[2], Math.max(8, Math.min(127, Math.round(q[3])))]).sort((x, y) => x[0] - y[0]); if (Q.length) T[k].clips.push(clipNotas(a * 4, (z - a) * 4, Q, (z - a) * 4, n)); },
    /** Dibujo de batería: una letra por semicorchea (x fuerte, o normal, . suave), o varias filas {pad: dibujo}. Se repite cada 1, 2 o 4 compases. */
    bateria(k, n, a, z, filas, cada = 1) { const N = []; for (const [pad, s] of Object.entries(filas)) [...s].forEach((c, i) => { if (c != '-') N.push([i / 4, .25, 36 + +pad, { x: 114, o: 82, '.': 48 }[c]]); }); const l = cada * 4; T[k].clips.push(clipNotas(a * 4, (z - a) * 4, N.sort((x, y) => x[0] - y[0]), l, n)); },
    /** Recorre semicorcheas: f(paso desde a, acorde, pulso) devuelve notas [corrimiento, largo, nota, fuerza]. */
    pasos(k, n, a, z, A, f) { const N = []; for (let i = 0; i < (z - a) * 16; i++) { const t = a * 4 + i / 4; for (const q of f(i, acordeEn(A, t), t) || []) N.push([t + q[0], q[1], q[2], q[3]]); } X.clip(k, n, a, z, N); },
    /** Acordes tenidos; si una nota sigue en el acorde siguiente no vuelve a pegar. */
    tenidos(k, n, a, z, A, f, vel = 88) { const N = [], ab = {}; for (const c of [...A.filter(c => c[0] >= a * 4 - 1e-6 && c[0] < z * 4), null]) { const H = c ? f(c) : [], t = c ? c[0] : z * 4; for (const m in ab) if (!H.includes(+m)) { N.push([ab[m], t - ab[m] + (c ? .08 : 0), +m, vel]); delete ab[m]; } for (const m of H) ab[m] ??= t; } X.clip(k, n, a, z, N); },
    /** Frase escrita sobre una vuelta de 24 pulsos: [pulso, largo, nota]. */
    frase(k, n, a, z, F, vel = 104, sube = 0) { const N = []; for (let b = a * 4, v = 0; b < z * 4; b += 24, v++) for (const [t, l, m] of F[v % F.length]) N.push([b + t, l * .96, m + sube, vel - (t % 3 ? 10 : 0)]); X.clip(k, n, a, z, N); },
    curva(k, par, C, log) { const p = T[k] || G[k]; p.auto[par] = par == 'vol' ? dB(C) : curvaDe(log, C); },
    corte(k, C) { X.curva(k, 'inst.corte', C, INSTR[T[k].inst.tipo].p.corte); },
    /** La voz: [compás original desde, hasta, compás de acá, dB de más si esa parte está grabada más bajo]. Los cortes caen donde quien canta respira (VOZ.cortes, medidos). */
    voz(k, partes, o = {}) { const p = T[k], s = VOZ.audio, F = b => VOZ.cortes[b] ?? 1 + 4 * b; for (const [a, z, en, gan = 0] of partes) { const i = F(a), f = F(z); p.clips.push(clipAudio(en * 4 + (i - 1 - 4 * a) * 1.5, s, { modo: 'tiempo', off: i * 1.5, dur: (f - i) * 1.5, largo: 0, gan, fi: .04, fo: o.fo ?? .12, n: 'Voz' })); } p.clips.sort((x, y) => x.ini - y.ini); },
    /** La música cede cuando se canta: [desde, hasta, dB] sobre el volumen del grupo. */
    ceder(L) { for (const k in L) { let v = 0; const C = [[0, 0]], a = (b, d) => { if (d != v) { C.push([b - .01, v], [b, d]); v = d; } }; L[k].forEach(([x, z, d], i) => { a(x, d); if (L[k][i + 1]?.[0] != z) a(z, 0); }); G[k].auto.vol = dB(C); } },
    /** Volumen general por partes: [compás, dB]. Los quiebres van más abajo para que el drop pegue por contraste. */
    general(L) { const v = faderDb(P.maestro.vol); P.maestro.auto.vol = dB(L.map(([b, d]) => [b, v + d])); },
    fin(marcas, largo) { const i = P.pistas.findIndex(p => p.tipo == 'envio'); P.pistas.splice(i, 0, ...L.filter(p => p.tipo == 'grupo' ? L.some(q => q.grupo == p.id && q.clips.length) : p.clips.length)); for (const c of P.pistas.flatMap(p => p.clips)) if (c.audio && !P.audios[c.audio]) ficha(Banco.porId.get(c.audio)); marcar(marcas); P.bucle = { on: false, a: marcas[1][0] * 4, b: marcas[2][0] * 4 }; return largo; }
  }; return X;
}
const EQ = p => nuevoFx('eq', p), VOZ = { cortes: {}, audio: null };
const master = (g = {}) => [nuevoFx('eq', { hp: 26, ...g }), nuevoFx('compresor', { umbral: -14, ratio: 1.7, ata: .03, rel: .18, gan: 0 }), nuevoFx('saturacion', { tipo: 'master', drive: 1.5, tono: 20000, sal: -1.5 })];
/** Cadena de la voz: apenas un corte de graves y un compresor suave. El color de JMSN no se toca. */
const cadenaVoz = () => [EQ({ hp: 90, g3: .8, f3: 3200, q3: 1 }), nuevoFx('compresor', { umbral: -20, ratio: 1.8, ata: .012, rel: .16, gan: 0 })];
const kitSolo = (n, ...s) => instBat({ n, pads: kit(...s) }), uno = 'x---x---x---x---';
/** Bombo en negras de a a z, que falta en el último medio compás para dejar entrar lo que sigue. */
const bombo = (X, a, z, aire = .5) => { const N = []; for (let b = a * 4; b < (z - aire) * 4 - 1e-6; b++) N.push([b, .25, 36, 118]); X.clip('kick', 'Bombo', a, z, N); };
const caja = (X, a, z, c = '-') => X.bateria('palmas', 'Palmas', a, z, { 0: '----x-------x---', 1: '----x-------x--' + c }, 1);

/* melodías sobre la vuelta: respiran con la corchea de la voz (1,5 pulsos) */
const CANTO = [[0, 3, 77], [3, 3, 75], [6, 6, 72], [12, 3, 75], [15, 3, 77], [18, 1.5, 77], [19.5, 1.5, 75], [21, 1.5, 80], [22.5, 1.5, 82]];
const CANTO2 = [[0, 1.5, 77], [1.5, 1.5, 80], [3, 3, 82], [6, 3, 84], [9, 3, 80], [12, 3, 77], [15, 3, 75], [18, 1.5, 77], [19.5, 1.5, 79], [21, 1.5, 80], [22.5, 1.5, 82]];
const LLAMA = [[0, 1.5, 65], [1.5, 1.5, 70], [3, 3, 73], [7.5, 1.5, 72], [9, 6, 68], [18, 1.5, 65], [19.5, 1.5, 67], [21, 3, 68]];

/* ================= 1. AFTERLIFE ================= cine, oscuridad, quiebres largos y un lead enorme. 125 BPM */
function afterlife() {
  const X = armador('Love Me - Afterlife', 125), { T, G } = X;
  X.grupo('r', 'Ritmo', '#8d9aa5'); X.grupo('b', 'Bajos', '#c98a5a'); X.grupo('v', 'Voz', '#cfc060'); X.grupo('m', 'Música', '#7f95d1'); X.grupo('f', 'Efectos', '#a88bcb');
  X.notas('kick', 'r', 'Bombo', kitSolo('Bombo', 'bombos-afterlife')); X.notas('palmas', 'r', 'Palmas', kitSolo('Palmas', 'palmas-oscura', 'redoblantes-techno'), { rev: -16 });
  X.notas('hats', 'r', 'Platillos', kitSolo('Platillos', 'platillos-cerrados-metalico', 'platillos-abiertos-oscuro', 'platillos-y-crash-ride-techno', 'percusion-shaker-firme'), { rev: -26 });
  X.notas('toms', 'r', 'Toms y rim', kitSolo('Toms', 'percusion-tom-grave', 'percusion-tom-medio', 'redoblantes-rim-con-sala', 'percusion-tom-profundo'), { rev: -14 });
  X.notas('bajo', 'b', 'Bajo rodante', instSinte(sonido('Rodante')), { fx: [EQ({ hp: 34 })] });
  X.notas('gru', 'b', 'Bajo que gruñe', instSinte(sonido('Reese')), { p: { corte: 420, sub: .3 }, fx: [nuevoFx('saturacion', { tipo: 'valvula', drive: 12, sal: -4, tono: 4500 }), EQ({ hp: 70 })] });
  X.audio('voz', 'v', 'Voz', { rev: -15, eco: -22, fx: cadenaVoz() });
  X.notas('arp', 'm', 'Arpegio metálico', instSinte(sonido('Secuencia metálica')), { rev: -14, eco: -14, fx: [EQ({ hp: 260 })] });
  X.notas('plu', 'm', 'Pluck', instSinte(sonido('Pluck melódico')), { rev: -14, eco: -16, fx: [EQ({ hp: 180, g3: -2, f3: 2600 })] });
  X.notas('pad', 'm', 'Colchón oscuro', instSinte(sonido('Oscuro')), { rev: -10, fx: [EQ({ hp: 120, g3: -2, f3: 2800 })] });
  X.notas('cor', 'm', 'Coro', instSinte(sonido('Coro de voces')), { rev: -7, fx: [EQ({ hp: 190, g3: -4, f3: 2600 })] });
  X.notas('che', 'm', 'Chelos', instGrab(Banco.lib.instrumentos.find(i => i.id == 'i-chelos')), { rev: -9, p: { aA: .15, aR: 1.2 }, fx: [EQ({ hp: 70 })] });
  X.notas('muro', 'm', 'Muro de sierras', instSinte(sonido('Supersierra')), { rev: -14, p: { corte: 5200 }, fx: [nuevoFx('puerta', { pasos: 'xx-xx-xx-xx-xx-x', cada: .25, largo: .85, piso: .12 }), EQ({ hp: 170, g3: -2.5, f3: 2400 })] });
  X.notas('lead', 'm', 'Lead', instSinte(sonido('Supersierra')), { rev: -9, eco: -13, p: { voces: 7, desaf: 16, corte: 6500, o2: 'cuadrada', v2: .35, oct2: -1, mono: 1, glide: .06, aA: .008, aR: .3 }, fx: [nuevoFx('saturacion', { tipo: 'valvula', drive: 8, sal: -3, tono: 9000 }), EQ({ hp: 220, g3: -2, f3: 3000 })] });
  X.notas('cam', 'm', 'Campana', instSinte(sonido('Campana FM')), { rev: -8, eco: -12 });
  X.notas('pia', 'm', 'Piano', instGrab(Banco.lib.instrumentos.find(i => i.id == 'i-piano-vertical')), { rev: -9, eco: -20, p: { aR: 1.2, corte: 4200 }, fx: [EQ({ hp: 90 })] });
  X.audio('fx', 'f', 'Subidas e impactos', { rev: -16 }); X.audio('fx2', 'f', 'Subidas e impactos 2', { rev: -16 });
  // 0 entrada · 16 groove · 32 gancho · 44 verso · 68 a capela · 74 drop 1 · 86 con voz · 98 gran quiebre · 122 silencio · 124 drop 2 · 136 con voz · 160 a capela · 166 drop final · 178 salida · 202 fin
  const vu = (a, z) => acordes(a, z), pe = (a, z) => acordes(a, z, 'p');
  const HAR = [...pe(0, 32), ...vu(32, 44), ...pe(44, 68), ...vu(68, 98), ...pe(98, 122), ...vu(124, 178), ...pe(178, 202)];
  for (const [a, z] of [[0, 32], [32, 44], [44, 62], [74, 86], [86, 98], [124, 136], [136, 160], [166, 178], [178, 202]]) bombo(X, a, z, a == 0 || a == 124 || a == 166 ? .25 : .5);
  for (const [a, z] of [[16, 32], [32, 43.5], [44, 61.5], [74, 97.5], [124, 159.5], [166, 194]]) caja(X, a, z);
  for (const [a, z, d] of [[4, 16, 0], [16, 43.5, 1], [44, 61.5, 1], [74, 97.5, 2], [124, 159.5, 2], [166, 178, 2], [178, 194, 1]]) X.bateria('hats', 'Platillos', a, z, { 0: d ? 'o.x.o.x.o.x.o.x.' : '--.---.---.---.-', ...(d && { 1: '--x---x---x---x-', 3: '..o...o...o...o.' }), ...(d > 1 && { 2: 'o-o-o-o-o-o-o-o-' }) });
  for (const [a, z] of [[8, 31.5], [32, 43.5], [44, 67], [74, 97.5], [124, 159.5], [166, 200]]) X.bateria('toms', 'Toms y rim', a, z, { 0: '---o------o-----' + '---o------o-----' + '---o------o---oo', 1: '------o---------' + '------o-------o-' + '------o---------', 2: 'o-----o-----o-----o-----o-----o-----o-----o-----' }, 3);   // el rim cae cada 6 semicorcheas: el pulso de la voz
  const rueda = (i, [, , r]) => i % 4 ? [[0, .22, r + ((i % 16 == 7 || i % 16 == 14) ? 12 : 0), [0, 78, 112, 92][i % 4]]] : [];
  for (const [a, z] of [[8, 31.5], [32, 43.5], [44, 61.5], [74, 97.5], [124, 159.5], [166, 194]]) X.pasos('bajo', 'Bajo', a, z, HAR, rueda);
  for (const [a, z] of [[74, 98], [124, 160], [166, 178]]) X.tenidos('gru', 'Gruñido', a, z, HAR, c => [c[2] + (c[2] < 32 ? 12 : 0)], 96);
  const met = (i, [, , , H]) => { const o = [0, 3, 1, 2, 3, 1][Math.floor(i / 3) % 6]; return i % 3 == 1 ? [] : [[0, .2, H[o] + 12, i % 3 ? 64 : 104]]; }, pl = (i, [, , , H]) => [[0, .2, H[(i * 3 + Math.floor(i / 8)) % 4] + (i % 8 == 5 ? 24 : 12), i % 3 ? 66 : 106]];
  X.pasos('arp', 'Arpegio lejos', 12, 44, HAR, met); X.pasos('arp', 'Arpegio', 50, 67, HAR, met); X.pasos('arp', 'Arpegio drop', 74, 98, HAR, met); X.pasos('arp', 'Arpegio vuelve', 110, 122, HAR, met); X.pasos('arp', 'Arpegio drop', 124, 178, HAR, met); X.pasos('arp', 'Se aleja', 178, 196, HAR, met);
  X.pasos('plu', 'Pluck', 56, 68, HAR, pl); X.pasos('plu', 'Pluck', 86, 98, HAR, pl); X.pasos('plu', 'Pluck sube', 112, 122, HAR, pl); X.pasos('plu', 'Pluck', 136, 160, HAR, pl);
  for (const [a, z] of [[0, 32], [32, 44], [44, 68], [68, 74], [74, 98], [98, 122], [124, 160], [160, 166], [166, 178], [178, 202]]) X.tenidos('pad', 'Colchón', a, z, HAR, c => c[3], 84);
  for (const [a, z] of [[56, 68], [68, 74], [104, 122], [124, 136], [148, 160], [160, 166], [166, 178]]) X.tenidos('cor', 'Coro', a, z, HAR, c => c[3].slice(1).map(m => m + (a == 166 ? 12 : 0)), 88);
  for (const [a, z] of [[68, 74], [98, 122], [160, 166]]) X.tenidos('che', 'Chelos', a, z, HAR, c => [c[2] + 12, c[3][0]], 78);
  for (const [a, z] of [[74, 86], [92, 98], [124, 136], [148, 160], [166, 178]]) X.tenidos('muro', 'Muro', a, z, HAR, c => [...c[3], c[3][1] + 12], 92);
  X.frase('lead', 'Lead', 74, 86, [CANTO], 106); X.frase('lead', 'Lead', 124, 136, [CANTO, CANTO2], 112); X.frase('lead', 'Lead final', 166, 178, [CANTO2, CANTO], 118);
  X.frase('cam', 'Campana', 20, 32, [LLAMA], 78, 12); X.frase('cam', 'Campana', 110, 122, [LLAMA], 84, 12); X.frase('cam', 'Campana con el lead', 124, 136, [CANTO], 92, 12); X.frase('cam', 'Campana con el lead', 166, 178, [CANTO2, CANTO], 100, 12); X.frase('cam', 'Despedida', 184, 196, [LLAMA], 70, 12);
  const mano = (i, [t0, , r, H], t) => t - t0 < .01 || i % 8 == 0 ? [[0, 2, r + 12, 66], [.5, 1.6, H[0], 50], [1, 1.4, H[1], 54], [1.5, 1.2, H[2], 58]] : []; X.pasos('pia', 'Piano', 68, 74, HAR, mano); X.pasos('pia', 'Piano del quiebre', 98, 112, HAR, mano); X.pasos('pia', 'Piano', 160, 166, HAR, mano);
  X.voz('voz', [[4, 12, 32], [20, 36, 44, 7], [0, 4, 68], [36, 44, 86], [52, 68, 98, 1.5], [68, 84, 136], [84, 88.3, 160]]);
  const f = (id, b, g = 0) => golpe(T.fx, id, b, g); f('impactos-cine', 0, -6); f('subidas-ruido-4-compases', 28, -5); f('impactos-boom-oscuro', 32, -4); f('subidas-ruido-4-compases', 40, -6); f('impactos-boom-oscuro', 44, -5); f('subidas-tonal-4-compases', 63.5, -5); f('impactos-cine', 68, -3); f('subidas-platillo-real-crece', 71, -2); f('impactos-boom-grave', 74, 0); f('platillos-y-crash-crash-ancho', 74, -4); f('platillos-y-crash-crash-ancho', 86, -5); f('impactos-cine', 98, -3); f('bajadas-ruido-4-compases', 98, -7); f('subidas-tonal-8-compases', 114, -3); f('subidas-redoble-4-compases', 118, -5); f('impactos-gong', 122, -5);
  f('impactos-boom-grave', 124, 1); f('platillos-y-crash-crash-real', 124, -3); f('platillos-y-crash-crash-ancho', 136, -5); f('impactos-cine', 160, -3); f('subidas-platillo-real-crece', 163, -1); f('impactos-boom-grave', 166, 1); f('platillos-y-crash-crash-real', 166, -2); f('bajadas-ruido-4-compases', 178, -6); f('impactos-boom-oscuro', 178, -3); repartir(T.fx, T.fx2);
  X.corte('arp', [[12, 350], [31, 1300], [32, 700], [44, 500], [67, 2600], [74, 1700], [98, 2400], [110, 320], [121, 4200], [124, 1900], [160, 2600], [166, 3200], [178, 2000], [196, 300]]);
  X.corte('plu', [[56, 260], [67, 2400], [86, 560], [98, 800], [112, 220], [121.9, 3800], [136, 620], [160, 1100]]); X.corte('pad', [[0, 160], [31, 520], [44, 260], [67, 900], [68, 300], [74, 600], [98, 220], [121, 1500], [124, 700], [178, 600], [202, 140]]);
  X.corte('bajo', [[8, 110], [31, 230], [44, 180], [62, 240], [74, 300], [98, 330], [124, 330], [160, 380], [166, 420], [178, 260], [194, 110]]); X.corte('lead', [[74, 3800], [86, 5000], [124, 5200], [136, 7500], [166, 7000], [178, 9500]]);
  X.curva('plu', 'vol', [[56, -20], [67, -5], [86, -8], [112, -22], [121.9, -3], [136, -8]]);
  for (const g of ['m', 'b']) bombeoAuto(G[g], g == 'b' ? .75 : .6, [[0, 61.5], [74, 97.5], [124, 159.5], [166, 202]]);
  X.ceder({ m: [[32, 44, -1], [44, 62, -4], [62, 68, -10], [86, 98, -3.5], [112, 122, -3], [136, 160, -3]] });
  P.maestro.fx = master({ g1: 1, f1: 60 });
  X.general([[0, -1], [32, -1], [61.99, -1], [62, -2], [73.99, -2], [74, 0], [97.99, 0], [98, -3], [112, -3], [123.99, -1.5], [124, 0], [159.99, 0], [160, -2.5], [165.99, -2], [166, .5], [178, .5]]);
  return X.fin([[0, 'Entrada'], [16, 'Groove'], [32, 'Gancho'], [44, 'Verso'], [62, 'Sube'], [68, 'A capela'], [74, 'Drop 1'], [86, 'Drop 1 con voz'], [98, 'Gran quiebre'], [112, 'Sube'], [122, 'Silencio'], [124, 'Drop 2'], [136, 'Drop 2 con voz'], [160, 'A capela'], [166, 'Drop final'], [178, 'Salida']], 202);
}

/* ================= 2. JUAN HANSEN ================= banda en la pista: guitarra, bajo eléctrico, congas y la voz seca adelante. 122 BPM */
function hansen() {
  const X = armador('Love Me - a lo Juan Hansen', 122), { T, G } = X;
  X.grupo('r', 'Ritmo', '#e0a458'); X.grupo('b', 'Bajos', '#c98a5a'); X.grupo('v', 'Voz', '#cfc060'); X.grupo('g', 'Guitarras', '#d9705f'); X.grupo('m', 'Teclas', '#66b39a'); X.grupo('f', 'Efectos', '#a8a39a');
  X.notas('kick', 'r', 'Bombo', kitSolo('Bombo', 'bombos-indie-dance')); X.notas('palmas', 'r', 'Palmas', kitSolo('Palmas', 'palmas-ancha', 'palmas-grupo-real'), { rev: -22 });
  X.notas('hats', 'r', 'Platillos', kitSolo('Platillos', 'platillos-cerrados-909', 'platillos-abiertos-909', 'percusion-pandereta', 'percusion-cencerro'), { rev: -30 });
  X.audio('con', 'r', 'Congas', { rev: -24, fx: [EQ({ hp: 170 })] }); X.audio('sha', 'r', 'Shaker', { fx: [EQ({ hp: 500 })] });
  X.notas('ele', 'b', 'Bajo eléctrico', instGrab(Banco.lib.instrumentos.find(i => i.id == 'i-bajo-electrico')), { p: { aR: .08 }, fx: [EQ({ hp: 75, g2: 2, f2: 700 }), nuevoFx('compresor', { umbral: -22, ratio: 4, ata: .008, rel: .12, gan: 2 })] });
  X.notas('sub', 'b', 'Bajo de sinte', instSinte(sonido('Indie rasposo')), { p: { corte: 420, sub: .7 }, fx: [EQ({ hp: 32 })] });
  X.audio('voz', 'v', 'Voz', { rev: -22, eco: -27, fx: cadenaVoz() });
  const ins = id => instGrab(Banco.lib.instrumentos.find(i => i.id == id));
  X.notas('rif', 'g', 'Guitarra tapada', ins('i-guitarra-electrica-limpia'), { pan: -.28, rev: -20, eco: -20, p: { aR: .06 }, fx: [EQ({ hp: 150, g3: 1.5, f3: 2200 }), nuevoFx('compresor', { umbral: -24, ratio: 3, ata: .006, rel: .1, gan: 2 })] });
  X.notas('ras', 'g', 'Guitarra que abre', ins('i-guitarra-electrica-limpia'), { pan: .3, rev: -14, eco: -20, p: { aR: .5 }, fx: [EQ({ hp: 170 }), nuevoFx('coro', { vel: .5, prof: .3, mez: .35 })] });
  X.notas('can', 'g', 'Guitarra que canta', ins('i-guitarra-electrica-calida'), { rev: -13, eco: -13, p: { aR: .35 }, fx: [nuevoFx('saturacion', { tipo: 'ampli', drive: 9, sal: -4, tono: 5200 }), EQ({ hp: 180 })] });
  X.notas('dis', 'g', 'Guitarra con distorsión', ins('i-guitarra-electrica-con-distorsion'), { rev: -17, fx: [EQ({ hp: 110, g3: -4, f3: 2800, q3: .7, g4: -2, f4: 6500 }), nuevoFx('ancho', { w: 1.3, mono: 160 })] });
  X.notas('rho', 'm', 'Piano eléctrico', instSinte(sonido('Rhodes FM')), { rev: -16, eco: -22, fx: [EQ({ hp: 160 }), nuevoFx('temblor', { cada: 1.5, vol: .12, pan: .4 })] });
  X.notas('pad', 'm', 'Colchón cálido', instSinte(sonido('Cálido')), { rev: -14, fx: [EQ({ hp: 150 })] });
  X.audio('fx', 'f', 'Transiciones', { rev: -18 }); X.audio('fx2', 'f', 'Transiciones 2', { rev: -18 });
  // 0 entrada · 16 riff · 24 gancho · 42 riff · 48 verso · 72 estribillo · 96 guitarra y voz · 102 puente · 120 final con todo · 144 solo · 156 despedida con voz · 162 salida · 178 fin
  const vu = (a, z) => acordes(a, z), pe = (a, z) => acordes(a, z, 'p'), HAR = [...pe(0, 24), ...vu(24, 48), ...pe(48, 72), ...vu(72, 96), ...pe(96, 120), ...vu(120, 162), ...pe(162, 178)];
  for (const [a, z, q = .25] of [[0, 24], [24, 42], [42, 48], [48, 72], [72, 96], [108, 120, .5], [120, 144], [144, 162], [162, 178]]) bombo(X, a, z, q);
  for (const [a, z] of [[8, 23.75], [24, 47.75], [48, 71.75], [72, 95.75], [108, 119.5], [120, 176]]) caja(X, a, z, a < 24 ? '-' : '.');
  for (const [a, z, d] of [[4, 24, 0], [24, 48, 1], [48, 72, 1], [72, 95.75, 2], [102, 108, 0], [108, 119.5, 1], [120, 161.75, 2], [162, 176, 1]]) X.bateria('hats', 'Platillos', a, z, { 0: 'o.o-o.o-o.o-o.oo', 1: '--x---x---x---x-', ...(d && { 2: '----o-------o--.' }), ...(d > 1 && { 3: 'o--o--o---o-o---' }) });
  const bucle = (k, id, a, z, g = 0) => { const s = Banco.info(id); T[k].clips.push(clipAudio(a * 4, s, { modo: 'tiempo', dur: (z - a) * 4, largo: s.comp * 4, gan: g })); };
  for (const [a, z] of [[0, 47.75], [48, 95.75], [102, 119.5], [120, 178]]) bucle('con', 'loops-de-percusion-congas-latinas', a, z); for (const [a, z] of [[16, 47.75], [48, 95.75], [96, 119.5], [120, 170]]) bucle('sha', 'loops-de-percusion-shaker-con-swing', a, z);
  // bajo: corcheas a contratiempo con notas fantasma y octava al final del compás
  const li = (i, [, , r]) => { const q = { 2: [.42, 0, 112], 5: [.2, 0, 66], 6: [.42, 0, 108], 10: [.42, 0, 112], 11: [.2, 12, 74], 13: [.2, 0, 70], 14: [.42, 0, 110], 15: [.2, 12, 86] }[i % 16]; return q ? [[0, q[0], r + q[1], q[2]]] : i % 16 ? [] : [[0, .2, r, 72]]; };
  const BA = [[8, 23.75], [24, 47.75], [48, 71.75], [72, 95.75], [102, 119.5], [120, 161.75], [162, 174]]; for (const [a, z] of BA) { X.pasos('sub', 'Bajo', a, z, HAR, li); X.pasos('ele', 'Bajo eléctrico', a, z, HAR, (i, c) => li(i, c).map(([t, l, m, v]) => [t, l, m + 12, v])); }
  // riff de guitarra: agrupa 3+3+4+2+4, el mismo cruce que hace la voz contra el bombo
  const rif = (i, [, , r, H]) => { const s = i % 16, L = { 0: 0, 3: 1, 6: 2, 7: 1, 10: 3, 12: 2, 14: 1 }[s]; return L == null ? [] : [[0, .2, H[L], s % 3 && s != 10 ? 84 : 106], ...(s == 0 || s == 10 ? [[0, .2, r + 24, 78]] : [])]; };
  for (const [a, z] of [[12, 23.75], [24, 47.75], [54, 71.75], [72, 95.75], [96, 119.5], [120, 161.75], [162, 174]]) X.pasos('rif', 'Riff', a, z, HAR, rif);
  const ras = (i, [t0, l, r, H], t) => Math.abs(t - t0) < .01 ? [0, 1, 2, 3].map(k => [k * .03, l > 3 ? 3 : l * .9, H[k] + (k ? 0 : 12), 92 - 6 * k]) : (t - t0) % 3 == 1.5 && l > 3 ? [1, 2, 3].map(k => [k * .02, .5, H[k], 70]) : [];
  for (const [a, z] of [[42, 48], [72, 96], [96, 108], [120, 162]]) X.pasos('ras', 'Rasguido', a, z, HAR, ras);
  const SOLO = [[0, 1.5, 65], [1.5, .75, 68], [2.25, 3, 70], [6, 1.5, 72], [7.5, .75, 70], [8.25, 3.5, 68], [12, 1.5, 65], [13.5, 1.5, 68], [15, 3, 67], [18, 1.5, 65], [19.5, 1.5, 67], [21, 1.5, 68], [22.5, 1.5, 70]], SOLO2 = [[0, 1.5, 77], [1.5, 1.5, 75], [3, 3, 73], [6, .75, 72], [6.75, .75, 75], [7.5, 4, 77], [12, 1.5, 75], [13.5, 1.5, 72], [15, 3, 70], [18, 1.5, 70], [19.5, 1.5, 72], [21, 1.5, 73], [22.5, 1.5, 75]];
  X.frase('can', 'Guitarra contesta', 42, 48, [SOLO], 100); X.frase('can', 'Solo', 144, 156, [SOLO, SOLO2], 110); X.frase('can', 'Se va', 162, 168, [SOLO], 80);
  const dis = (i, [t0, l, r], t) => Math.abs(t - t0) < .01 ? [[0, l * .97, r + 12, 100], [0, l * .97, r + 19, 92]] : []; X.pasos('dis', 'Distorsión', 84, 96, HAR, dis); X.pasos('dis', 'Distorsión', 120, 156, HAR, dis);
  const rho = (i, [t0, l, , H], t) => Math.abs(t - t0) < .01 ? H.map((m, k) => [.5 + .01 * k, Math.min(l, 2.5), m, 74]) : (t - t0) % 3 == 2 && l > 3 ? H.slice(1).map(m => [0, .4, m, 62]) : []; for (const [a, z] of [[48, 72], [96, 120], [156, 170]]) X.pasos('rho', 'Teclas', a, z, HAR, rho);
  for (const [a, z] of [[60, 72], [72, 96], [102, 120], [120, 162]]) X.tenidos('pad', 'Colchón', a, z, HAR, c => c[3], 76);
  X.voz('voz', [[4, 16.5, 24], [20, 36, 48, 6], [36, 52, 72], [52, 68, 96, 1.5], [68, 84, 120], [84, 88.3, 156]]);
  const f = (id, b, g = 0) => golpe(T.fx, id, b, g); for (const b of [24, 48, 72, 120, 144]) f('platillos-y-crash-crash-real', b, b == 120 ? -3 : -7); for (const b of [42, 102, 156, 162]) f('platillos-y-crash-crash-ancho', b, -10); f('subidas-ruido-4-compases', 116, -8); f('impactos-golpe-corto', 96, -5); repartir(T.fx, T.fx2);
  X.corte('rif', [[12, 900], [23, 3500], [24, 2600], [54, 1500], [71, 4500], [72, 6500], [96, 2500], [119, 7000], [120, 9000], [162, 6000], [174, 900]]); X.corte('pad', [[60, 350], [72, 800], [102, 300], [119, 1400], [120, 1000], [162, 500]]);
  bombeoAuto(G.b, .6, [[0, 95.75], [108, 178]]); bombeoAuto(G.m, .45, [[0, 95.75], [108, 178]]); bombeoAuto(G.g, .2, [[0, 95.75], [108, 178]]);
  X.ceder({ g: [[48, 72, -4], [72, 96, -2], [96, 108, -3], [108, 144, -2]], m: [[48, 72, -3], [72, 144, -2]] });
  P.maestro.fx = master({ g1: 1, f1: 70, g4: -.5, f4: 9000 });
  X.general([[0, -1], [48, -1], [71.99, -1], [72, 0], [95.99, 0], [96, -1], [108, -1], [119.99, -1], [120, .5], [162, .5]]);
  return X.fin([[0, 'Entrada'], [16, 'Riff'], [24, 'Gancho'], [42, 'Guitarra'], [48, 'Verso'], [72, 'Estribillo'], [96, 'Guitarra y voz'], [102, 'Puente'], [108, 'Vuelve el bombo'], [120, 'Final con todo'], [144, 'Solo de guitarra'], [156, 'Despedida'], [162, 'Salida']], 178);
}

/* ================= 3. MIND AGAINST ================= hipnosis: un arpegio que cambia todo el tiempo, sinte analógico y un solo quiebre. 124 BPM */
function mind() {
  const X = armador('Love Me - Mind Against', 124), { T, G } = X;
  X.grupo('r', 'Ritmo', '#8d9aa5'); X.grupo('b', 'Bajos', '#c98a5a'); X.grupo('v', 'Voz', '#cfc060'); X.grupo('m', 'Música', '#62a9c4'); X.grupo('f', 'Efectos', '#a88bcb');
  X.notas('kick', 'r', 'Bombo', kitSolo('Bombo', 'bombos-deep')); X.notas('palmas', 'r', 'Palmas', kitSolo('Palmas', 'palmas-oscura', 'redoblantes-rim-con-sala'), { rev: -15 });
  X.notas('hats', 'r', 'Platillos', kitSolo('Platillos', 'platillos-cerrados-oscuro', 'platillos-abiertos-oscuro', 'platillos-y-crash-ride-suave', 'percusion-shaker-suave'), { rev: -24 });
  X.notas('per', 'r', 'Percusión', kitSolo('Percusión', 'percusion-tom-profundo', 'percusion-madera', 'percusion-gota-fm', 'percusion-tom-medio'), { rev: -13, eco: -18 });
  X.notas('sub', 'b', 'Sub', instSinte(sonido('Sub limpio')), { fx: [EQ({ hp: 28 })] });
  X.notas('bajo', 'b', 'Bajo analógico', instSinte(sonido('Afterlife')), { p: { res: 4 }, fx: [EQ({ hp: 65 })] });
  X.audio('voz', 'v', 'Voz', { rev: -14, eco: -19, fx: cadenaVoz() });
  X.notas('arp', 'm', 'Arpegio', instSinte(sonido('Pluck melódico')), { rev: -14, eco: -13, p: { voces: 2, desaf: 8, aD: .28, aR: .2, res: 6 }, fx: [EQ({ hp: 130 }), nuevoFx('phaser', { vel: .06, prof: 1.2, mez: .3 })] });
  X.notas('sec', 'm', 'Segunda voz del arpegio', instSinte(sonido('Pluck de vidrio')), { rev: -10, eco: -10, pan: .25, fx: [EQ({ hp: 400 })] });
  X.notas('str', 'm', 'Cuerdas de máquina', instSinte(sonido('Cuerdas de máquina')), { rev: -9, p: { corte: 1600 }, fx: [EQ({ hp: 140 }), nuevoFx('coro', { vel: .3, prof: .4, mez: .4 })] });
  X.notas('dro', 'm', 'Dron', instSinte(sonido('Oscuro')), { rev: -12, fx: [EQ({ hp: 90 })] });
  X.notas('lea', 'm', 'Lead melancólico', instSinte(sonido('Lead melancólico')), { rev: -9, eco: -11, p: { corte: 1900, glide: .1 }, fx: [EQ({ hp: 200, g3: -2, f3: 3000 })] });
  X.notas('cor', 'm', 'Coro', instSinte(sonido('Coro de voces')), { rev: -7, fx: [EQ({ hp: 200, g3: -4, f3: 2600 })] });
  X.audio('amb', 'f', 'Ambiente', { rev: -20 }); X.audio('fx', 'f', 'Transiciones', { rev: -14 }); X.audio('fx2', 'f', 'Transiciones 2', { rev: -14 });
  // 0 entrada · 16 aparece el arpegio · 32 verso · 56 se abre · 68 gancho · 86 hipnosis · 98 quiebre · 128 vuelve · 152 lead · 164 final con voz · 188 a capela · 194 salida · 218 fin
  const vu = (a, z) => acordes(a, z), pe = (a, z) => acordes(a, z, 'p'), HAR = [...pe(0, 56), ...vu(56, 104), ...pe(104, 128), ...vu(128, 194), ...pe(194, 218)];
  for (const [a, z, q = .25] of [[0, 32], [32, 56], [56, 86], [86, 98, .5], [128, 152], [152, 188], [194, 218]]) bombo(X, a, z, q);
  for (const [a, z] of [[24, 55.75], [56, 97.5], [128, 187.75], [194, 210]]) X.bateria('palmas', 'Palmas', a, z, { 0: '----x-------x---', 1: '---.------.-----' });
  for (const [a, z, d] of [[8, 32, 0], [32, 56, 1], [56, 97.5, 2], [128, 152, 2], [152, 187.75, 3], [194, 210, 1]]) X.bateria('hats', 'Platillos', a, z, { 0: '--o---o---o---o-', ...(d && { 3: '.o.o.o.o.o.o.o.o' }), ...(d > 1 && { 1: '--o---o---o---o-' }), ...(d > 2 && { 2: 'o-.-o-.-o-.-o-.-' }) });
  for (const [a, z] of [[4, 32], [32, 56], [56, 97.5], [104, 128], [128, 188], [194, 216]]) X.bateria('per', 'Percusión', a, z, { 0: '-------o--------' + '----------o-----' + '-------o------o-', 1: 'o-----.-----o-----.-----o-----.-----o-----.-----', 2: '-----------.----' + '---.------------' + '-----------.----' }, 3);
  // sub largo a contratiempo y bajo analógico con la nota que contesta
  const su = (i, [, , r]) => i % 4 == 2 ? [[0, .46, r, 108]] : [], ba = (i, [, , r]) => { const q = { 2: [.45, 12, 100], 6: [.45, 12, 92], 9: [.22, 12, 62], 10: [.45, 12, 100], 14: [.3, 12, 92], 15: [.22, 24, 72] }[i % 16]; return q ? [[0, q[0], r + q[1], q[2]]] : []; };
  for (const [a, z] of [[8, 31.75], [32, 55.75], [56, 97.5], [128, 187.75], [194, 212]]) { X.pasos('sub', 'Sub', a, z, HAR, su); if (a >= 32) X.pasos('bajo', 'Bajo', a, z, HAR, ba); } X.tenidos('sub', 'Sub largo', 110, 126, HAR, c => [c[2]], 70);
  // un solo arpegio que nunca para: cinco notas contra dieciséis, así tarda cinco compases en repetirse
  const ORD = [0, 2, 1, 3, 2], ar = (i, [, , , H]) => [[0, .2, H[ORD[i % 5]] + (i % 5 == 3 ? 12 : 0), i % 3 == 0 ? 106 : i % 3 == 1 ? 60 : 76]], se = (i, [, , , H]) => i % 6 == 3 ? [[0, .4, H[(i / 3 | 0) % 4] + 24, 84]] : [];
  for (const [a, z] of [[12, 32], [32, 56], [56, 98], [98, 128], [128, 188], [188, 214]]) X.pasos('arp', 'Arpegio', a, z, HAR, ar); for (const [a, z] of [[44, 56], [62, 98], [116, 128], [128, 188], [194, 206]]) X.pasos('sec', 'Contesta', a, z, HAR, se);
  for (const [a, z] of [[0, 56], [98, 128], [188, 218]]) X.tenidos('dro', 'Dron', a, z, HAR, c => [c[2] + 12, c[3][0]], 80);
  for (const [a, z] of [[44, 56], [56, 98], [98, 128], [128, 188], [188, 206]]) X.tenidos('str', 'Cuerdas', a, z, HAR, c => c[3], 82);
  X.frase('lea', 'Lead se asoma', 56, 68, [LLAMA], 88); X.frase('lea', 'Lead', 86, 98, [LLAMA, CANTO.map(([t, l, m]) => [t, l, m - 12])], 98); X.frase('lea', 'Lead', 152, 164, [CANTO, CANTO2], 104); X.frase('lea', 'Lead se va', 200, 212, [LLAMA], 78);
  for (const [a, z] of [[110, 128], [152, 164], [176, 194]]) X.tenidos('cor', 'Coro', a, z, HAR, c => c[3].slice(1), 84);
  X.voz('voz', [[20, 36, 32, 7], [4, 16.5, 68], [0, 4, 98], [52, 68, 104, 1.5], [36, 52, 128], [68, 88.3, 164]]);
  for (const [a, z] of [[0, 32], [98, 128], [194, 218]]) { const s = Banco.info('ambientes-viento-grave'); for (let b = a; b < z; b += 8) T.amb.clips.push(clipAudio(b * 4, s, { modo: 'libre', largo: 0, dur: Math.min((z - b) * 4, s.d * 124 / 60), fi: 2, fo: 2 })); }
  const f = (id, b, g = 0) => golpe(T.fx, id, b, g); f('impactos-boom-oscuro', 0, -8); f('subidas-ruido-8-compases', 24, -11); f('impactos-boom-oscuro', 32, -8); f('subidas-ruido-4-compases', 52, -10); f('platillos-y-crash-crash-ancho', 56, -8); f('impactos-boom-oscuro', 86, -7); f('impactos-cine', 98, -6); f('bajadas-ruido-4-compases', 98, -9); f('subidas-ruido-8-compases', 120, -6); f('impactos-boom-grave', 128, -3); f('platillos-y-crash-crash-ancho', 128, -7); f('platillos-y-crash-crash-ancho', 152, -8); f('platillos-y-crash-crash-ancho', 164, -8); f('impactos-cine', 188, -7); f('impactos-boom-oscuro', 194, -7); repartir(T.fx, T.fx2);
  X.corte('arp', [[12, 130], [32, 330], [44, 420], [56, 900], [68, 420], [86, 650], [97, 2200], [98, 260], [110, 340], [127.9, 4800], [128, 620], [152, 1500], [164, 800], [187, 2200], [188, 500], [214, 120]]); X.curva('arp', 'inst.res', [[0, 5], [98, 6], [120, 10], [128, 5]], INSTR.sinte.p.res);
  X.corte('str', [[44, 300], [56, 1300], [68, 700], [98, 500], [127.9, 4200], [128, 1000], [152, 2200], [188, 1500], [206, 300]]); X.corte('bajo', [[32, 180], [56, 340], [98, 420], [128, 380], [152, 560], [188, 600], [194, 300], [212, 140]]); X.corte('dro', [[0, 130], [30, 380], [98, 200], [127, 900], [188, 500], [218, 130]]);
  for (const g of ['m', 'b']) bombeoAuto(G[g], g == 'b' ? .8 : .5, [[0, 97.5], [128, 187.75], [194, 218]]);
  X.ceder({ m: [[32, 56, -8], [68, 86, -3.5], [98, 104, -1], [104, 128, -3], [128, 152, -4], [164, 188, -3.5], [188, 194, -1]] });
  P.maestro.fx = master();
  X.general([[0, -1.5], [32, -1.5], [55.99, -1], [56, -.5], [97.99, -.5], [98, -3], [112, -3], [127.99, -1.5], [128, 0], [187.99, .5], [188, -2.5], [193.99, -2.5], [194, -.5]]);
  return X.fin([[0, 'Entrada'], [16, 'Aparece el arpegio'], [32, 'Verso'], [56, 'Se abre'], [68, 'Gancho'], [86, 'Hipnosis'], [98, 'Quiebre a capela'], [104, 'Puente'], [120, 'Sube'], [128, 'Estribillo'], [152, 'Lead'], [164, 'Final con voz'], [188, 'Voz sola'], [194, 'Salida']], 218);
}
return { VOZ, versiones: { afterlife, hansen, mind } };
})();
