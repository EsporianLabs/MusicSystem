/* Dos versiones épicas del remix, armadas dentro de Sónico a partir del proyecto oficial.
   Lo original son clips de audio reordenados; lo nuevo son notas con instrumentos de Sónico, todo editable. */
const LUZ = ['D', 'F', 'C', 'G'], ESTR = ['D', 'F', 'G', 'D'], OSC = ['Dm', 'C', 'Bb', 'F'], rep = (L, n) => Array.from({ length: n }, () => L).flat();
const ARMONIA = [...rep(['Dm'], 32), ...rep(LUZ, 4), ...rep(ESTR, 2), ...rep(LUZ, 2), ...rep(ESTR, 2), ...rep(LUZ, 4), ...rep(ESTR, 2), ...rep(LUZ, 2), ...rep(['Dm'], 8), ...rep(['Bb', 'F', 'Dm', 'G'], 2), ...rep(OSC, 4), ...rep(LUZ, 2), ...rep(ESTR, 4), ...rep(LUZ, 2), ...rep(['Dm'], 16)];
const RAIZ = { D: 38, Dm: 38, F: 41, C: 36, G: 43, Bb: 34 };                                   // bajo
const CORO = { D: [62, 64, 69, 74], Dm: [62, 65, 69, 74], F: [60, 65, 69, 72], C: [60, 64, 67, 72], G: [59, 62, 67, 74], Bb: [58, 62, 65, 74] };   // voces cercanas, para que un acorde pase al otro sin saltos
const CUERPO = { D: [50, 57], Dm: [50, 57], F: [53, 60], C: [48, 55], G: [55, 62], Bb: [46, 53] };   // 120 a 400 Hz: lo que le faltaba al remix
const TEMA = { D: [74, 76, 69], Dm: [74, 77, 69], F: [72, 77, 69], C: [76, 72, 67], G: [74, 71, 67], Bb: [74, 77, 70] }, TEMA2 = { D: [81, 79, 76], Dm: [81, 77, 74], F: [77, 81, 72], C: [76, 79, 72], G: [79, 74, 71], Bb: [77, 74, 70] };

/** Reordena el tema: partes = [compás desde, hasta, {quita: [pistas]}] o {nuevo: acordes}. Devuelve el acorde de cada compás nuevo y dónde quedó cada parte. */
function reordenarTema(partes) {
  const viejos = P.pistas.map(p => [p, p.clips]), arm = [], donde = []; for (const p of P.pistas) p.clips = [];
  let en = 0; partes.forEach((q, i) => { const ant = partes[i - 1], seguido = ant && !ant.nuevo && ant[1] == q[0];
    if (q.nuevo) { arm.push(...q.nuevo); donde.push([en, null, q.nuevo.length]); en += q.nuevo.length; return; }
    const [a, b, o = {}] = q, sig = partes[i + 1], sigue = sig && !sig.nuevo && sig[0] == b; arm.push(...ARMONIA.slice(a, b)); donde.push([en, a, b - a]);
    for (const [p, C] of viejos) { if (p.tipo != 'audio' || o.quita?.includes(p.n)) continue;
      for (const c of C) { const x = Math.max(c.ini, a * 4), y = Math.min(c.ini + c.dur, b * 4); if (y - x < .01) continue; p.clips.push({ ...c, id: uid(), ini: x + (en - a) * 4, off: c.off + x - c.ini, dur: y - x, fi: !seguido && x > c.ini + .01 ? Math.min(p.n == 'Voz' ? 1 : .02, (y - x) / 2) : c.fi }); }
      if (!sigue && ['Voz', 'Guitarra', 'Cortes de voz', 'Colchón'].includes(p.n)) { const u = p.clips.at(-1), c = C.find(c => c.ini <= b * 4 && c.ini + c.dur > b * 4 + .5 || Math.abs(c.ini - b * 4) < .01); if (u && c && Math.abs(u.ini + u.dur - (en + b - a) * 4) < .01) { const cola = Math.min(p.n == 'Voz' ? 7 : 4, c.ini + c.dur - b * 4); if (c.audio == u.audio) p.colas = [...p.colas || [], { ...c, id: uid(), ini: (en + b - a) * 4, off: c.off + b * 4 - c.ini, dur: cola, fo: cola * .9 }]; } } }   // lo que queda sonando se apaga solo, no se corta
    en += b - a; });
  for (const p of P.pistas) if (p.colas) { for (const c of p.colas) { const s = p.clips.filter(x => x.ini >= c.ini - .01).sort((x, y) => x.ini - y.ini)[0], d = s ? Math.min(c.dur, s.ini - c.ini) : c.dur; if (d > .5) p.clips.push({ ...c, dur: d, fo: d * .9 }); } delete p.colas; }
  for (const p of P.pistas) p.clips?.sort((x, y) => x.ini - y.ini); P.largo = en; return { arm, donde, total: en };
}
const curvaDe = (s, L) => L.map(([b, v]) => [b * 4, norm(s, v)]), dB = L => L.map(([b, v]) => [b * 4, dbFader(v)]);
function capas(arm) {
  const T = {};
  return { T,
    pista(k, n, inst, vol, o = {}) { const p = T[k] = nuevaPista('notas', n, { inst: { ...inst, p: { ...inst.p, ...o.p } }, vol: dbFader(vol), envA: dbFader(o.rev ?? -60), envB: dbFader(o.eco ?? -60), fx: o.fx || [], color: o.color, grupo: o.grupo }); if (o.p) delete p.p; return p; },
    /** Escribe una parte: f(acorde, compás) devuelve notas [pulso, largo, nota, fuerza] de ese compás. */
    toca(k, a, l, n, f) { const N = []; for (let i = 0; i < l; i++) for (const q of f(arm[a + i], i, a + i) || []) N.push([q[0] + i * 4, q[1], q[2], Math.round(q[3])]); T[k].clips.push(clipNotas(a * 4, l * 4, N.sort((x, y) => x[0] - y[0]), l * 4, n)); },
    /** Lo mismo, pero si el acorde sigue igual la nota se sostiene en vez de volver a pegar. */
    sosten(k, a, l, n, V, vel = 88) { const N = [], ab = {}; for (let i = 0; i <= l; i++) { const A = i < l ? V[arm[a + i]] : []; for (const m in ab) if (!A.includes(+m)) { N.push([ab[m] * 4, (i - ab[m]) * 4 + (i < l ? .1 : 0), +m, vel]); delete ab[m]; } for (const m of A) ab[m] ??= i; } T[k].clips.push(clipNotas(a * 4, l * 4, N.map(q => [q[0], Math.min(q[1], l * 4 - q[0]), q[2], q[3]]), l * 4, n)); }
  };
}
const grab = id => instGrab(Banco.lib.instrumentos.find(i => i.id == id)), sin = n => instSinte(sonido(n));
const golpe = (p, id, b, gan = 0, o = {}) => { const s = Banco.lib.sonidos.find(x => x.id == id); if (!s) throw Error('No está ' + id); p.clips.push(clipAudio(b * 4, s, { modo: s.bpm ? 'tiempo' : 'libre', largo: 0, gan, ...o })); };
/** Reparte los golpes en dos pistas para que ninguno pise a otro. */
function repartir(p, q) { const L = p.clips.sort((x, y) => x.ini - y.ini); p.clips = []; const fin = [0, 0]; for (const c of L) { const i = fin[0] <= c.ini + .01 ? 0 : fin[1] <= c.ini + .01 ? 1 : -1; const d = i < 0 ? (fin[0] < fin[1] ? 0 : 1) : i, t = [p, q][d]; if (i < 0) { const u = t.clips.at(-1); u.dur = c.ini - u.ini; u.fo = Math.min(1, u.dur / 2); } t.clips.push(c); fin[d] = c.ini + c.dur; } }
const bombeoAuto = (g, cuanto, L) => { const f = nuevoFx('bombeo', { fuente: 'pulso', cada: 1, cuanto, largo: .3 }); g.fx.push(f); g.auto[f.id + '.cuanto'] = L.flatMap(([a, b]) => [[a * 4 - .02, 0], [a * 4, cuanto], [b * 4 - .02, cuanto], [b * 4, 0]]).filter(q => q[0] >= 0); if (!L.some(([a]) => a == 0)) g.auto[f.id + '.cuanto'].unshift([0, 0]); };
const pistaN = n => P.pistas.find(p => p.n == n), baja = (n, d) => { const p = pistaN(n); p.vol = dbFader(faderDb(p.vol) + d); };
function marcar(L) { P.marcas = L.map(([b, n]) => ({ b: b * 4, n })); }
function cerrarTema(nuevas) { const i = P.pistas.findIndex(p => p.tipo == 'envio'); P.pistas.splice(i, 0, ...nuevas.filter(p => p.tipo == 'grupo' || p.clips.length)); P.pistas = P.pistas.filter(p => p.tipo != 'audio' || p.clips.length); const us = Banco.usados(P); for (const c of P.pistas.flatMap(p => p.clips || [])) if (c.audio && !P.audios[c.audio]) ficha(Banco.porId.get(c.audio)); for (const id in P.audios) if (!us.has(id)) delete P.audios[id]; }
/** Menos aspereza y más cuerpo en lo que ya estaba. */
function templar() { pistaN('Guitarras').fx.push(nuevoFx('eq', { g2: 1.5, f2: 260, q2: .7, g3: -3, f3: 3300, q3: .7 })); pistaN('Música').fx.push(nuevoFx('eq', { g2: 2, f2: 240, q2: .7, g3: -3, f3: 3400, q3: .7 })); }

/* ================= 1. CATEDRAL ================= órgano de tubos, cuerdas que no paran, tambores de orquesta */
function catedral() {
  P.id = uid() + uid(); P.n = 'Deléctrico - Catedral (épica 1)'; const { arm, total } = reordenarTema([[0, 68, { }], { nuevo: rep(OSC, 3) }, [64, 72, { quita: ['Voz'] }], [72, 104], [112, 184]]);
  // 0 entrada · 56 quiebre · 68 catedral · 80 sube · 88 drop 1 · 104 con voz · 120 puente · 136 sube · 144 drop 2 · 152 con voz · 168 final · 176 salida · 192 fin
  for (const n of ['Redoble', 'Golpes y tambores']) { const p = pistaN(n); p.clips = p.clips.filter(c => c.ini < 64 * 4 || c.ini >= 80 * 4 - 1); }
  templar(); baja('Guitarra distorsionada', -2); baja('Sinte metálico', -3); baja('Arpegio', -2.5); baja('Guitarra', -1);
  const O = nuevaPista('grupo', 'Orquesta', { color: '#b07cc6', vol: dbFader(0) }), g = { grupo: O.id, color: O.color }, { T, pista, toca, sosten } = capas(arm);
  pista('org', 'Órgano de tubos', grab('i-organo-de-tubos'), -10.5, { ...g, rev: -8, p: { aA: .12, aR: 1.4 }, fx: [nuevoFx('eq', { hp: 45, g3: -3, f3: 3000 }), nuevoFx('coro', { vel: .25, prof: .35, mez: .45 })] });
  pista('ped', 'Pedal del órgano', grab('i-organo-de-tubos'), -10, { ...g, rev: -14, p: { aA: .05, aR: .5 }, fx: [nuevoFx('eq', { hp: 38, lp: 900 })] });
  pista('ost', 'Cuerdas en semicorcheas', sin('Cuerdas de máquina'), -1, { ...g, rev: -13, eco: -24, p: { aA: .012, aD: .14, aS: .25, aR: .12, corte: 2200, envF: 1, fD: .12 }, fx: [nuevoFx('eq', { hp: 110, g2: 2, f2: 260 })] });
  pista('cue', 'Cuerdas largas', sin('Cuerdas de máquina'), -12, { ...g, rev: -9, p: { aA: .5, aR: 1.6, corte: 2400 }, fx: [nuevoFx('eq', { hp: 120, g2: 2, f2: 280 })] });
  pista('cor', 'Coro', sin('Coro de voces'), -14, { ...g, rev: -7, fx: [nuevoFx('eq', { hp: 180 })] });
  pista('met', 'Metales', sin('Supersierra'), -10, { ...g, rev: -12, p: { oct1: -1, o2: 'cuadrada', v2: .35, oct2: -1, voces: 5, desaf: 13, corte: 260, envF: 3, fA: .09, fD: .9, fS: .25, aA: .03, aS: .85, aR: .5 }, fx: [nuevoFx('saturacion', { tipo: 'valvula', drive: 9, sal: -3, tono: 5000 }), nuevoFx('eq', { hp: 45 })] });
  pista('him', 'Himno', sin('Lead melancólico'), -3.5, { ...g, rev: -10, eco: -15, p: { voces: 5, desaf: 13, corte: 3000, sub: .15 }, fx: [nuevoFx('eq', { hp: 200, g3: -2, f3: 3500 })] });
  pista('cam', 'Campanas tubulares', grab('i-campanas-tubulares'), -4, { ...g, rev: -8, p: { largo: 1, aR: 3 } });
  const TK = nuevaPista('notas', 'Tambores de orquesta', { ...g, inst: instBat({ n: 'Orquesta', pads: kit('bombos-orquesta', 'bombos-orquesta-2', 'percusion-tom-profundo', 'percusion-tom-grave', 'percusion-tom-medio', 'percusion-claves') }), vol: dbFader(-7), envA: dbFader(-11), fx: [nuevoFx('eq', { hp: 32 })] }); T.tk = TK;
  const FXa = nuevaPista('audio', 'Impactos y subidas', { ...g, vol: dbFader(-8), envA: dbFader(-18) }), FXb = nuevaPista('audio', 'Impactos y subidas 2', { ...g, vol: dbFader(-8), envA: dbFader(-18) });
  const acento = [1, .45, .5, .85, .45, .55, .9, .45, .5, .85, .45, .5, 1, .5, .8, .6], ostin = (alto, f = 1) => (A, i) => { const [r, q] = CUERPO[A], t = CORO[A][0], S = [r, q, t, q, r, t, q, r, t, q, r, q, t, q, r, t]; return S.flatMap((m, s) => [[s / 4, .2, m, 112 * acento[s] * f], ...(alto ? [[s / 4, .2, m + 12, 90 * acento[s] * f]] : [])]); };
  const crece = (f, l) => (A, i, b) => f(A, i, b).map(([t, d, m, v]) => [t, d, m, Math.max(12, v * (.35 + .65 * i / l))]);
  // verso: apenas se anuncia
  toca('ost', 40, 16, 'Se anuncia', crece(ostin(false, .7), 16)); sosten('cue', 48, 8, 'Cuerdas', CUERPO, 70);
  // quiebre
  sosten('ped', 56, 12, 'Pedal', Object.fromEntries(Object.entries(RAIZ).map(([k, v]) => [k, [v]])), 70); sosten('cue', 56, 12, 'Cuerdas', CUERPO, 74);
  // la catedral: órgano solo, reloj, tambores lejos y todo creciendo
  const ORG = Object.fromEntries(Object.keys(CORO).map(k => [k, [...CUERPO[k], ...CORO[k]]])), PED = Object.fromEntries(Object.entries(RAIZ).map(([k, v]) => [k, [v]]));
  sosten('org', 68, 12, 'Órgano', ORG, 96); sosten('ped', 68, 19, 'Pedal', PED, 96); toca('ost', 72, 16, 'Cuerdas suben', crece(ostin(true), 14)); sosten('cor', 76, 11, 'Coro', CORO, 84); sosten('org', 80, 7, 'Órgano', ORG, 104);
  const late = (A, i) => i % 2 ? [[3.5, .4, 37, 62]] : [[0, .5, 36, 100], [.75, .4, 37, 58]], reloj = [0, 1, 2, 3].map(t => [t, .2, 41, t % 2 ? 26 : 40]), tk = (A, i) => [[0, .5, 36, 122], [.75, .3, 38, 78], [1.5, .3, 39, 86], [2, .5, 37, 104], [2.75, .3, 38, 80], [3.25, .3, 39, 74], [3.5, .3, 40, 92]];
  toca('tk', 68, 12, 'Corazón y reloj', (A, i) => [...late(A, i), ...reloj]); toca('tk', 80, 7, 'Tambores crecen', crece((A, i) => tk(A, i), 6));
  // drops
  const metal = (A, i) => i % 2 ? [] : [[0, 3.4, RAIZ[A], 118], [0, 3.4, RAIZ[A] + 12, 108], [0, 3.4, CUERPO[A][1], 92]], himno = V => (A, i) => { const [x, y, z] = (Math.floor(i / 4) % 2 ? TEMA2 : TEMA)[A], q = i % 4; return q == 3 ? [[0, 3.6, V == 2 ? x + 12 > 86 ? x : x : x, 112]] : [[0, 1.5, x, 114], [1.5, .75, y, 96], [2.25, 1.65, z, 106]]; };
  for (const [a, l, ult] of [[88, 16, 0], [144, 8, 0], [168, 8, 1]]) { sosten('org', a, l, 'Órgano', ORG, ult ? 112 : 100); toca('ost', a, l, 'Cuerdas', ostin(true)); sosten('cor', a, l, 'Coro', CORO, 100); toca('met', a, l, 'Metales', metal); toca('him', a, l, 'Himno', himno(1)); toca('tk', a, l, 'Tambores', tk); toca('cam', a, l, 'Campanas', (A, i) => i % 4 ? [] : [[0, 4, CORO[A][0], 100]]); }
  for (const [a, l] of [[104, 16], [152, 16]]) { toca('ost', a, l, 'Cuerdas con voz', ostin(false, .75)); sosten('cue', a, l, 'Cuerdas largas', CUERPO, 78); toca('met', a, l, 'Metales', (A, i) => i % 4 ? [] : metal(A, 0)); toca('tk', a, l, 'Tambores con voz', (A, i) => i % 2 ? [[2.75, .3, 38, 70], [3.5, .3, 39, 76]] : [[0, .5, 36, 100]]); }
  // puente y segunda subida
  sosten('ped', 120, 23, 'Pedal', PED, 80); sosten('org', 128, 15, 'Órgano', ORG, 78); toca('ost', 128, 15, 'Cuerdas suben', crece(ostin(true), 14)); sosten('cor', 136, 7, 'Coro', CORO, 92); toca('tk', 120, 16, 'Corazón', late); toca('tk', 136, 7, 'Tambores crecen', crece(tk, 6));
  // salida
  sosten('org', 176, 8, 'Se apaga', { Dm: [38, 50, 57, 62] }, 70); toca('ost', 176, 8, 'Se aleja', (A, i) => ostin(false, .8 * (1 - i / 9))(A, i));
  // golpes de efecto
  golpe(FXa, 'impactos-cine', 56, -4); golpe(FXa, 'impactos-gong', 68, -5); golpe(FXa, 'subidas-tonal-8-compases', 79, -6); golpe(FXa, 'subidas-platillo-real-crece', 83, -3);
  for (const a of [88, 144]) { golpe(FXa, 'impactos-boom-grave', a, -2); golpe(FXa, 'platillos-y-crash-crash-real', a, -4); golpe(FXa, 'impactos-cine', a + 8 > 151 ? 152 : a + 8, -6); } golpe(FXa, 'impactos-cine', 120, -4); golpe(FXa, 'subidas-tonal-8-compases', 135, -6); golpe(FXa, 'subidas-platillo-real-crece', 139, -3); golpe(FXa, 'impactos-boom-grave', 168, -2); golpe(FXa, 'platillos-y-crash-crash-real', 168, -4); golpe(FXa, 'subidas-ruido-4-compases', 164, -8); golpe(FXa, 'impactos-boom-oscuro', 176, -5); repartir(FXa, FXb);
  const co = INSTR.sinte.p.corte; T.ost.auto['inst.corte'] = curvaDe(co, [[40, 500], [56, 1100], [72, 450], [87, 5200], [88, 2600], [104, 1500], [119, 1500], [128, 450], [143, 6000], [144, 3000], [152, 1600], [168, 3600], [176, 1800], [184, 300]]); T.org.auto.vol = dB([[68, -15], [80, -13], [87, -10.5], [88, -13], [120, -13], [128, -20], [143, -10.5], [144, -13], [168, -11.5], [176, -10], [184, -34]]);
  O.auto.vol = dB([[0, 0], [80, 0], [86.9, -2.5], [88, 0], [136, 0], [142.9, -2.5], [144, 0]]); bombeoAuto(O, .5, [[88, 120], [144, 184]]); cerrarTema([O, ...Object.values(T), FXa, FXb]);
  marcar([[0, 'Entrada'], [16, 'Groove'], [32, 'Verso'], [48, 'Estribillo'], [56, 'Quiebre'], [68, 'Catedral'], [80, 'Sube'], [88, 'Drop 1'], [104, 'Drop 1 con voz'], [120, 'Puente'], [136, 'Sube'], [144, 'Drop 2'], [152, 'Drop 2 con voz'], [168, 'Final'], [176, 'Salida']]); P.bucle = { on: false, a: 68 * 4, b: 96 * 4 }; return total;
}

/* ================= 2. AMANECER ================= piano íntimo, pluck cálido y un tema simple que se queda */
function amanecer() {
  P.id = uid() + uid(); P.n = 'Deléctrico - Amanecer (épica 2)'; const { arm, total } = reordenarTema([[0, 56], [112, 136], [72, 104], [56, 72], [136, 184]]);
  // 0 entrada · 56 puente con voz · 80 drop 1 · 96 con voz · 112 quiebre · 128 drop 2 · 136 con voz · 152 final · 160 salida · 176 fin
  templar(); for (const n of ['Guitarra distorsionada', 'Sinte metálico']) { const p = pistaN(n); p.clips = p.clips.filter(c => c.ini >= 128 * 4 - 1); } baja('Guitarra distorsionada', -5); baja('Sinte metálico', -5); baja('Arpegio', -4); baja('Piano', -4);
  const O = nuevaPista('grupo', 'Amanecer', { color: '#e39a6f', vol: dbFader(0) }), g = { grupo: O.id, color: O.color }, { T, pista, toca, sosten } = capas(arm);
  pista('pia', 'Piano íntimo', grab('i-piano-vertical'), -6, { ...g, rev: -10, eco: -20, p: { aR: .9, corte: 5200 }, fx: [nuevoFx('eq', { hp: 90, g2: 2, f2: 240, g3: -2, f3: 2800 })] });
  pista('plu', 'Pluck cálido', sin('Pluck melódico'), -6, { ...g, rev: -13, eco: -13, fx: [nuevoFx('eq', { hp: 130, g2: 1.5, f2: 300 })] });
  pista('pad', 'Colchón cálido', sin('Cálido'), -14, { ...g, rev: -11, fx: [nuevoFx('eq', { hp: 105, g2: 2, f2: 230 }), nuevoFx('ancho', { w: 1.3, mono: 160 })] });
  pista('che', 'Chelos', sin('Cuerdas de máquina'), -7, { ...g, rev: -11, p: { voces: 5, desaf: 11, corte: 1300, aA: .3, aR: 1.2, lfoP: 5, lfoT: .5 }, fx: [nuevoFx('eq', { hp: 90 })] });
  pista('mel', 'Tema', sin('Lead melancólico'), -1.5, { ...g, rev: -11, eco: -12, p: { o2: 'seno', v2: .7, oct2: 1, corte: 1900, glide: .09 }, fx: [nuevoFx('eq', { hp: 200, g3: -2, f3: 3200 })] });
  pista('gen', 'Voces del final', sin('Coro de voces'), -13, { ...g, rev: -8, fx: [nuevoFx('eq', { hp: 170 })] });
  pista('kal', 'Kalimba', grab('i-kalimba'), -12, { ...g, rev: -12, eco: -12, p: { largo: 1 } });
  const FXa = nuevaPista('audio', 'Transiciones', { ...g, vol: dbFader(-10), envA: dbFader(-16) }), FXb = nuevaPista('audio', 'Transiciones 2', { ...g, vol: dbFader(-10), envA: dbFader(-16) });
  const tema = alto => (A, i) => { const [x, y, z] = (Math.floor(i / 4) % 2 && alto ? TEMA2 : TEMA)[A], q = i % 4; return q == 3 ? [[0, 2.5, x, 104], [3, .9, z, 78]] : q == 1 ? [[0, 1.5, x, 104], [2, 1.5, z, 92]] : [[0, 1.5, x, 108], [1.5, .5, y, 84], [2, 1.8, z, 98]]; };
  const mano = (A, i) => { const [r, q] = CUERPO[A], C = CORO[A]; return [[0, 3.8, RAIZ[A] + (RAIZ[A] < 36 ? 12 : 0), 62], [0, 3.5, r, 60], [1, 2.5, q, 48], [1.5, 2.2, C[0], 46], [2.5, 1.4, C[1], 44]]; }, piano = (A, i) => [...mano(A, i), ...tema(1)(A, i).map(([t, d, m, v]) => [t, d, m, v * .82])];
  const arp = (A, i) => { const C = CORO[A], S = [C[0], C[2], C[1], C[3], C[2], C[0] + 12, C[3], C[1]]; return Array.from({ length: 16 }, (_, s) => [s / 4, .2, S[(s + (i % 2) * 3) % 8], s % 4 ? s % 2 ? 62 : 80 : 102]); }, kal = (A, i) => { const C = CORO[A]; return [[.75, 1, C[1] + 12, 70], [2.25, 1, C[2], 78], [3.5, 1, C[3], 64]]; };
  // el tema aparece temprano, chiquito
  toca('pia', 32, 24, 'Piano se asoma', (A, i) => i % 2 ? [] : mano(A, i).slice(1)); toca('plu', 40, 16, 'Pluck cerrado', arp); sosten('pad', 40, 16, 'Colchón', CUERPO, 70);
  toca('pia', 56, 23, 'Piano solo', (A, i) => i < 8 ? mano(A, i) : piano(A, i)); sosten('che', 60, 19, 'Chelos', CUERPO, 78); sosten('pad', 64, 15, 'Colchón', ORG2(), 84); toca('plu', 64, 15, 'Pluck se abre', arp); toca('kal', 56, 16, 'Kalimba', kal);
  // drop 1: cálido
  toca('mel', 80, 16, 'Tema', tema(1)); toca('plu', 80, 32, 'Pluck', arp); sosten('pad', 80, 32, 'Colchón', ORG2(), 92); sosten('che', 80, 32, 'Chelos', CUERPO, 84); toca('kal', 88, 24, 'Kalimba', kal);
  // quiebre: queda el piano
  toca('pia', 112, 15, 'Piano', piano); sosten('pad', 116, 11, 'Colchón', ORG2(), 84); sosten('che', 116, 11, 'Chelos', CUERPO, 84); toca('plu', 118, 9, 'Pluck se abre', arp); sosten('gen', 120, 7, 'Voces', CORO, 80);
  // drop 2: todos
  for (const [a, l] of [[128, 8], [152, 8]]) { toca('mel', a, l, 'Tema', tema(1)); toca('pia', a, l, 'Piano con el tema', (A, i) => tema(1)(A, i).flatMap(([t, d, m, v]) => [[t, d, m, v], [t, d, m - 12, v * .8]])); sosten('gen', a, l, 'Voces', CORO, 100); }
  toca('plu', 128, 40, 'Pluck', arp); sosten('pad', 128, 40, 'Colchón', ORG2(), 98); sosten('che', 128, 32, 'Chelos', CUERPO, 92); toca('kal', 136, 32, 'Kalimba', kal);
  toca('pia', 160, 14, 'Piano despide', (A, i) => [[0, 3.8, 50, 58], [0, 3.5, 57, 52], ...(i % 4 == 0 ? [[0, 1.5, 74, 84], [1.5, .5, 76, 66], [2, 2, 69, 76]] : i % 4 == 1 ? [[0, 3, 72, 70]] : [])]);
  golpe(FXa, 'impactos-cine', 56, -8); golpe(FXa, 'subidas-ruido-8-compases', 72, -7); golpe(FXa, 'subidas-platillo-real-crece', 76, -5); golpe(FXa, 'bajadas-ruido-4-compases', 112, -8); golpe(FXa, 'subidas-ruido-8-compases', 120, -7); golpe(FXa, 'subidas-platillo-real-crece', 124, -4); for (const a of [80, 128]) { golpe(FXa, 'impactos-boom-grave', a, -5); golpe(FXa, 'platillos-y-crash-crash-ancho', a, -6); } golpe(FXa, 'platillos-y-crash-crash-ancho', 152, -6); golpe(FXa, 'impactos-boom-oscuro', 160, -8); repartir(FXa, FXb);
  const co = INSTR.sinte.p.corte; T.plu.auto['inst.corte'] = curvaDe(co, [[40, 160], [56, 480], [64, 190], [79, 2600], [80, 520], [96, 800], [111, 420], [118, 200], [127, 3600], [128, 700], [144, 1000], [159, 1500], [160, 700], [168, 160]]); T.pad.auto['inst.corte'] = curvaDe(co, [[40, 350], [64, 380], [79, 2200], [80, 1000], [112, 700], [116, 350], [127, 2800], [128, 1300], [160, 1000], [168, 250]]); T.plu.auto.vol = dB([[40, -26], [48, -13], [64, -15], [79, -5], [80, -6], [160, -6], [168, -28]]); T.pad.auto.vol = dB([[40, -22], [56, -15], [64, -15], [79, -9], [80, -14], [160, -14], [168, -34]]);
  bombeoAuto(O, .55, [[80, 112], [128, 176]]); cerrarTema([O, ...Object.values(T), FXa, FXb]);
  marcar([[0, 'Entrada'], [16, 'Groove'], [32, 'Verso'], [48, 'Estribillo'], [56, 'Piano y voz'], [72, 'Sube'], [80, 'Drop 1'], [96, 'Drop 1 con voz'], [112, 'Quiebre'], [120, 'Sube'], [128, 'Drop 2'], [136, 'Drop 2 con voz'], [152, 'Final'], [160, 'Salida']]); P.bucle = { on: false, a: 64 * 4, b: 88 * 4 }; return total;
}
const ORG2 = () => Object.fromEntries(Object.keys(CORO).map(k => [k, [CUERPO[k][1], ...CORO[k].slice(0, 3)]]));
