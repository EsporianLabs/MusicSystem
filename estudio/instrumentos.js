/* Cambiar el instrumento de una pista: guitarras, vientos, cuerdas, teclas o sintes, probándolos sobre el tema.
   Vale también para pistas de audio: escucha qué notas tiene y las pasa a notas escritas. El original vuelve con un click. */
const FAMI = ['Guitarras', 'Vientos', 'Cuerdas', 'Teclas', 'Campanitas'];
/** Qué suele andar bien según lo que hace la pista, y por qué. */
const VAN = {
  colchon: ['un colchón', [['Guitarra infinita', 'eléctrica que no se apaga, sin el golpe de la púa'], ['Flauta traversa', 'aire arriba, muy abierto'], ['Corno francés', 'épico y redondo, de cine'], ['Violines', 'sección real, emotivo'], ['Muro de guitarras', 'distorsión sostenida, para el drop'], ['Clarinete', 'cálido, casi un sinte'], ['Violas', 'más oscuras que los violines'], ['Trompeta con sordina', 'lejana, de madrugada'], ['Copas de cristal', 'etéreo'], ['Vibráfono con arco', 'metal que flota'], ['Coro de voces', 'humano, sintético'], ['Cálido', 'el colchón clásico']]],
  melodia: ['una melodía', [['Guitarra eléctrica limpia', 'cada nota con su púa'], ['Saxo tenor', 'canta como una voz'], ['Flauta traversa', 'dulce y con aire'], ['Violín solo', 'el más triste'], ['Trompeta con sordina', 'íntima, de jazz'], ['Guitarra eléctrica con distorsión', 'para que grite'], ['Oboe', 'de película'], ['Flauta de bambú', 'orgánica, oriental'], ['Saxo soprano', 'agudo y expresivo'], ['Armónica', 'folk, solitaria'], ['Trompeta', 'épica, al frente'], ['Lead melancólico', 'el sinte cantante']]],
  arpegio: ['un arpegio', [['Guitarra eléctrica limpia', 'punteo de indie'], ['Guitarra eléctrica cálida', 'punteo oscuro, sin brillo'], ['Guitarra española', 'cuerdas de nylon'], ['Arpa', 'brilla sin molestar'], ['Chelos pellizcados', 'orquesta con ritmo'], ['Kalimba', 'orgánica'], ['Marimba', 'madera'], ['Dan Tranh', 'cuerda oriental'], ['Clarinete', 'notas cortas con aire'], ['Vibráfono', 'metal suave'], ['Pluck melódico', 'el pluck clásico']]],
  bajo: ['una línea grave', [['Bajo eléctrico', 'de verdad, con púa'], ['Guitarra eléctrica cálida', 'cuerdas graves, redondas'], ['Fagot', 'viento grave'], ['Chelos', 'arco grave'], ['Trombón', 'metal grave'], ['Sub limpio', 'solo el fondo'], ['Afterlife', 'bajo con cuerpo']]]
};
const notasPista = p => p.clips.flatMap(c => c.notas || []), medio = L => L.length ? [...L].sort((a, b) => a - b)[L.length >> 1] : 0;
/** Mira lo que toca la pista: si son notas largas, melodía, arpegio o bajo. */
function papelDe(p) { const N = notasPista(p); if (!N.length) return /bajo|bass|\bsub\b/i.test(p.n) ? 'bajo' : /arpeg|pluck/i.test(p.n) ? 'arpegio' : /guit|voz|vocal|lead|tema|melod/i.test(p.n) ? 'melodia' : 'colchon'; const d = medio(N.map(n => n[1])), m = medio(N.map(n => n[2])); return m < 47 ? 'bajo' : d >= 2.4 ? 'colchon' : d <= .55 ? 'arpegio' : 'melodia'; }
const LISTA = () => [...Banco.lib.instrumentos.map(i => ({ n: i.n, c: i.c || 'Teclas', t: i.t, i: () => instGrab(i), z: i.zonas })), ...SONIDOS.map(s => ({ n: s.n, c: 'Sintes', t: s.c, i: () => instSinte(s) }))];
const cambiaInst = p => p && (p.tipo == 'notas' ? p.inst && p.inst.tipo != 'bateria' : p.tipo == 'audio' && famDe(p.n) != 'bateria' && !familia(p.n) && p.clips.some(c => c.audio));

/* ---------- de audio a notas ---------- */
/** Las notas de un audio: [segundo, duración, nota, fuerza 0 a 1]. Se guarda lo escuchado para no repetirlo. */
async function notasDeAudio(id) {
  const K = 'notas' + id; if (PROB.golpes.has(K)) return PROB.golpes.get(K); const b = await Banco.cargar(id), N = await Separador.notas(b), mx = Math.max(.01, ...N.map(n => n[3])), R = N.filter(n => n[3] > mx * .32 && n[1] > .07).map(n => [n[0], n[1], n[2], n[3] / mx]).sort((x, y) => x[0] - y[0]);
  // un golpe, un soplo o una subida no tienen notas: lo que aparece son restos sueltos, débiles o sin parar de moverse
  const cub = R.reduce((s, n) => s + n[1], 0) / b.duration; PROB.golpes.set(K, { N: R, claro: mx > .38 && cub > .3 && medio(R.map(n => n[1])) > .1 }); return PROB.golpes.get(K);
}
/** Acorde del tema en ese lugar, en el registro del medio. Si no hay de dónde sacarlo, la tónica. */
function acordeAhi(b) { const g = acordeEn(b) ?? 0; return [0, 4, 7, 9].map(x => gradoNota(g + x, 3)); }
/** Pasa los clips de audio a notas. Donde no hay notas (ruido, golpes, subidas) pone el acorde del tema sostenido lo que dura el clip. */
async function aNotas(p) {
  const R = [], x = { notas: 0, acordes: 0 }; for (const c of p.clips) {
    if (!c.audio) { R.push(c); continue; } const L = c.largo || 0, T = L || c.dur, sem = Math.round(c.semis || 0), N = []; let q = c.rev ? null : await notasDeAudio(c.audio);
    if (q?.claro) for (const [s, d, m, v] of q.N) { let a = pulsoDeAudio(c, s) - (L ? c.lini || 0 : c.off), z = pulsoDeAudio(c, s + d) - (L ? c.lini || 0 : c.off); if (z <= .05 || a >= T - .05) continue; a = Math.max(0, a); z = Math.min(T, z); const g = Math.round(a * 4) / 4; if (Math.abs(g - a) < .07) a = g; if (z - a < .06) continue; N.push([+a.toFixed(4), +(z - a).toFixed(4), limita(m + sem, 12, 119), Math.round(limita(48 + 72 * v * aGan(Math.min(0, c.gan || 0)), 1, 127))]); }
    if (N.length) x.notas += N.length; else { x.acordes++; for (const m of acordeAhi(c.ini)) N.push([0, +T.toFixed(4), m, 84]); }
    N.sort((a, b) => a[0] - b[0]); for (let i = 0; i < N.length; i++) { const u = N[i]; for (let j = i + 1; j < N.length && N[j][0] < u[0] + u[1] + .13; j++) if (N[j][2] == u[2] && N[j][0] > u[0] + u[1] - .02 && N[j][3] < u[3] * .93) { u[1] = N[j][0] + N[j][1] - u[0]; N.splice(j--, 1); } }      // una nota partida por la mitad vuelve a ser una
    const U = {}; for (const n of N) { const u = U[n[2]]; if (u && u[0] + u[1] > n[0]) u[1] = Math.max(.05, n[0] - u[0]); U[n[2]] = n; }
    const { audio, modo, semis, gan, fi, fo, largo, lini, off, rev, ...y } = c; R.push({ ...y, off: L ? off : 0, largo: T, notas: N, era: { audio, modo, semis, gan, fi, fo, largo, lini, off, ...(rev ? { rev } : {}) } });
  } return { clips: R, ...x };
}

/* ---------- que al cambiar no salte el volumen ---------- */
/** Lo fuerte que se siente un sonido: el medio segundo más fuerte, con los graves pesando menos, como en el oído. */
function sentir(m, grave) { if (!grave) m = filtrar(m, 'hp', 150); const a = filtrar(m, 'hp', 1500), W = Math.round(SR * .4), E = []; for (let i = 0; i < Math.max(1, m.length - W / 2); i += W >> 1) E.push((energia(m, i, i + W) + 1.5 * energia(a, i, i + W)) / W); E.sort((x, y) => x - y); return enDb(E[Math.floor(E.length * .9)] ?? 0); }
function trozoDe(N) { if (!N.length) return [[0, 2, 60, 90]]; N = [...N].sort((a, b) => a[0] - b[0]); const t0 = N[0][0], s = P.bpm / 60, V = N.filter(n => n[0] < t0 + 2.2 * s).slice(0, 24); return V.map(n => [(n[0] - t0) / s, Math.min(2.4, n[1] / s), n[2], n[3]]); }
async function nivelInst(p, inst, N) {
  const c = new OfflineAudioContext(1, SR * 3, SR), Q = { ...P, maestro: { ...P.maestro, fx: [], auto: {} }, pistas: [{ ...p, id: 'medir', tipo: 'notas', inst, grupo: null, mudo: false, solo: false, fx: [], auto: {}, clips: [], celdas: {}, vol: 1, pan: 0, envA: 0, envB: 0 }] }; await Banco.preparar(Q);
  const O = new Motor(c, Q, Banco, { offline: true }), ch = O.pis.get('medir'); O.fin.disconnect(); ch.inst.sal.disconnect(); ch.inst.sal.connect(c.destination); for (const [t, d, m, v] of trozoDe(N)) O.voz(ch, t + .01, d, m, v); return sentir((await c.startRendering()).getChannelData(0), medio(N.map(n => n[2])) < 47);
}
async function nivelAudio(p) { const c = p.clips.reduce((a, b) => (b.audio ? b.dur : 0) > (a?.dur || 0) ? b : a, null), b = c?.audio && await Banco.cargar(c.audio); return b ? sentir(enMono(b, 0, SR * 60)) + (c.gan || 0) : null; }
/** Cuántas octavas hay que correr la pista para que caiga donde ese instrumento suena de verdad. */
function octavaPara(N, Z) { if (!Z?.length || !N.length) return 0; const lo = Z[0][0] - 3, hi = Z.at(-1)[0] + 4; let mej = 0, v = -1; for (const k of [0, 12, -12, 24, -24]) { let s = 0; for (const n of N) if (n[2] + k >= lo && n[2] + k <= hi) s += Math.sqrt(n[1]); if (s > v * 1.08 + 1e-9) { v = s; mej = k; } } return mej; }

/* ---------- cambiar ---------- */
async function ponerInst(p, x) {
  const e = estadoDe(p); if (e.yendo) { e.sig = x; return; } e.yendo = 1; let R = null;
  try {
    const inst = x.i(); if (p.tipo == 'audio') { e.nivel ??= await nivelAudio(p); R = await conAviso('Escuchando qué notas tiene', () => aNotas(p)); } if (R && !R.notas) e.nivel = Math.max(e.nivel ?? -99, -18 - Math.max(-40, faderDb(p.vol)));      // un soplo flojito no dice qué tan fuerte va un acorde: lo llevo al nivel de un colchón
    const N = R ? R.clips.flatMap(c => c.notas || []) : notasPista(p);
    if (!R) { p.antes ||= { inst: JSON.parse(JSON.stringify(p.inst)), auto: Object.fromEntries(Object.entries(p.auto).filter(([k]) => k.startsWith('inst.')).map(([k, v]) => [k, JSON.parse(JSON.stringify(v))])) }; e.nivel ??= await nivelInst(p, p.antes.inst, N); }
    if (x.z) inst.p.afin = octavaPara(N, x.z); const s = INSTR[inst.tipo].p.gan, n = await nivelInst(p, inst, N); if (e.nivel != null && isFinite(n)) inst.p.gan = +limita(inst.p.gan + e.nivel - n, s[1], s[2]).toFixed(1);
    if (!P.pistas.includes(p)) return; const v = p.inst; if (R) { p.clips = R.clips; p.tipo = 'notas'; }
    // las curvas que movían el sonido anterior siguen, traducidas al nuevo
    if (v) for (const k in p.auto) if (k.startsWith('inst.')) { const q = k.slice(5), a = INSTR[v.tipo].p[q], b = INSTR[inst.tipo].p[q], C = p.antes?.auto[k] || p.auto[k], a0 = INSTR[(p.antes?.inst || v).tipo].p[q] || a; if (!b || q == 'fuerza' && !Banco.grabado(inst)?.fuerza) { delete p.auto[k]; continue; } const V = C.map(y => desnorm(a0, y[1])), g0 = (p.antes?.inst || v).p.gan, abre = q == 'corte' && x.z ? Math.max(1, 9000 / Math.max(...V)) : 1; p.auto[k] = C.map((y, i) => [y[0], limita(norm(b, limita(q == 'gan' ? V[i] + inst.p.gan - g0 : V[i] * abre, b[1], b[2])), 0, 1), ...y.slice(2)]); }
    p.inst = inst; for (const k in p.antes?.auto || {}) if (!p.auto[k] && INSTR[inst.tipo].p[k.slice(5)] && k != 'inst.fuerza') p.auto[k] = p.antes.auto[k]; cambio('Cambiar a ' + x.n); await Banco.preparar(P); if (!M?.sonando) oirPista(p);
    if (R) avisar(R.notas ? `Encontré ${R.notas} notas y ahora las toca ${x.n}.` + (R.acordes ? ` En ${R.acordes} ${R.acordes == 1 ? 'clip que era' : 'clips que eran'} puro ruido puse el acorde del tema.` : '') : `Acá no había notas, era ruido o golpes. ${x.n} toca el acorde del tema en los mismos lugares.`, 'Deshacer', deshacer);
  } catch (er) { avisar('No se pudo cambiar: ' + er.message); } finally { e.yendo = 0; if (e.sig) { const y = e.sig; e.sig = null; ponerInst(p, y); } }
}
/** Hace sonar el primer acorde de la pista, para oír el cambio con el tema parado. */
async function oirPista(p) { sel.pista = p.id; const N = trozoDe(p.clips.find(c => c.notas?.length)?.notas || []), A = N.filter(n => n[0] < .03).slice(0, 6); await despertar(); for (const n of A) await notaOn(n[2], n[3]); setTimeout(() => A.forEach(n => notaOff(n[2])), limita(Math.max(...A.map(n => n[1])), .4, 1.6) * 1000); }
function volverInst(p) { if (p.antes) { p.inst = p.antes.inst; for (const k in p.auto) if (k.startsWith('inst.')) delete p.auto[k]; Object.assign(p.auto, p.antes.auto); delete p.antes; } else if (tieneOriginal(p)) alOriginal(p); else return; estadoDe(p).nivel = null; cambio('Volver al original'); Banco.preparar(P); }

/* ---------- panel ---------- */
/** Por qué no se va a escuchar el cambio con el tema sonando, si es así. */
function muda(p) { const g = P.pistas.find(q => q.id == p.grupo); if (p.mudo || g?.mudo) return 'Esta pista está silenciada (M).'; return P.pistas.some(q => q.solo) && !p.solo && !g?.solo ? 'Hay otras pistas en Solo (S): con el tema sonando, esta no se escucha.' : ''; }
function vInst(p) {
  const e = estadoDe(p), au = p.tipo == 'audio', T = LISTA(), pa = au ? papelDe(p) : e.papel ||= papelDe(p), [nomP, V] = VAN[pa], act = p.inst?.sonido, fam = e.fam || 'Van bien', hayO = !!p.antes || tieneOriginal(p), I = p.inst?.p;
  const G = fam == 'Van bien' ? V.map(([n, d]) => { const x = T.find(y => y.n == n); return x && { ...x, d }; }).filter(Boolean) : T.filter(x => x.c == fam).map(x => ({ ...x, d: x.c == 'Sintes' ? x.t : V.find(y => y[0] == x.n)?.[1] || (x.z && x.z.length ? `de ${nomNota(Math.round(x.z[0][0]))} a ${nomNota(Math.round(x.z.at(-1)[0]))}` : '') }));
  const i = G.findIndex(x => x.n == act), gira = n => G.length && ponerInst(p, G[(i + n + (i < 0 && n < 0 ? 1 : 0) + G.length) % G.length]);
  const pi = (s, v, k, n) => perilla(s, v, { n, poner: y => { k.startsWith('inst.') ? I[k.slice(5)] = y : p[k] = y; M?.poner(p.id, k, y); }, listo: () => cambio(n, { junta: 'ins' + k }) }), oct = d => { I.afin = limita((I.afin || 0) + d, -24, 24); cambio('Octava'); if (!M?.sonando) oirPista(p); };
  return h('div', { class: 'cam2' }, h('div', { class: 'camI' }, h('div', { class: 'fila' }, h('button', { title: 'Anterior', onclick: () => gira(-1) }, '◀'), h('button', { class: 'fuerte', id: 'insSig', title: 'Probar el siguiente', onclick: () => gira(1) }, 'Probar otro ▶')),
    au || hayO ? h('button', { id: 'insOrig', 'aria-pressed': String(au), title: 'Vuelve al sonido que tenía', onclick: () => { if (!au) volverInst(p); } }, 'El original') : '',
    au ? h('p', {}, 'Es audio: al elegir un instrumento escucho qué notas tiene y las escribo. El original no se pierde.') : h('div', { class: 'ctls fino' }, pi(INSTR[p.inst.tipo].p.gan, I.gan, 'inst.gan', 'Volumen'), pi(CTL_PISTA.envA, p.envA ?? 0, 'envA', 'Reverb'), pi(CTL_PISTA.envB, p.envB ?? 0, 'envB', 'Eco')),
    muda(p) ? h('p', { class: 'ojo' }, muda(p)) : '',
    p.inst?.tipo == 'muestras' ? h('div', { class: 'fila' }, h('button', { onclick: () => oct(-12), title: 'Una octava más grave' }, 'Más grave'), h('button', { onclick: () => oct(12), title: 'Una octava más aguda' }, 'Más agudo')) : ''),
    h('div', { class: 'insD' }, h('div', { class: 'chips', role: 'group', 'aria-label': 'Familia' }, ['Van bien', ...FAMI, 'Sintes'].map(f => h('button', { 'aria-pressed': String(f == fam), onclick: () => { e.fam = f; UI.abajo(); } }, f)), fam == 'Van bien' ? h('small', {}, `para ${nomP}`) : ''),
      h('div', { class: 'cands' }, G.map(x => h('button', { class: 'cand', 'aria-pressed': String(x.n == act), 'data-n': x.n, onclick: () => ponerInst(p, x) }, h('b', {}, x.n), h('span', {}, x.d || ''))))));
}
