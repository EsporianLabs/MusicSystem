// Motor de mezcla. El mismo codigo suena en vivo y exporta, asi lo que se escucha es lo que sale.
const SR = 44100, BLOQUE = 4, MP3 = 1105 / SR, DEMORA = .006;     // el MP3 agrega 25 ms de silencio al principio; el compresor de cada canal demora 6 ms
// id: [nombre, minimo, maximo, neutro, tipo, ayuda]
const PARAM = {
  vol: ['Volumen', -40, 9, 0, 'dB', 'Qué tan fuerte suena. Una curva que sube de a poco hace que el sonido entre suave.'],
  filtro: ['Filtro', 80, 20000, 20000, 'Hz', 'Tapa el brillo. Abajo suena como detrás de una pared; subirlo de a poco crea tensión.'],
  limpia: ['Corte de graves', 20, 3000, 20, 'Hz', 'Saca el peso de abajo. Subirlo antes de un drop hace que el golpe pegue más.'],
  graves: ['Graves', -18, 12, 0, 'dB', 'Cuerpo y peso.'],
  medios: ['Medios', -18, 12, 0, 'dB', 'Presencia. Mucho suena a teléfono, poco suena lejano.'],
  agudos: ['Agudos', -18, 12, 0, 'dB', 'Brillo y aire.'],
  comp: ['Compresión', 0, 100, 0, '%', 'Empareja lo fuerte con lo suave. Suena más denso y pegado; de más, suena aplastado.'],
  dist: ['Distorsión', 0, 100, 0, '%', 'De un calorcito apenas perceptible a pedal roto. El volumen se compensa solo.'],
  wob: ['Filtro que se mueve', 0, 100, 0, '%', 'Abre y cierra el filtro al ritmo del tema. Es lo que hace hablar a un bajo.'],
  fas: ['Phaser', 0, 100, 0, '%', 'Barrido de avión que pasa. Da movimiento y un aire psicodélico.'],
  coro: ['Chorus', 0, 100, 0, '%', 'Duplica el sonido apenas desafinado: queda más ancho y ochentoso.'],
  trem: ['Trémolo', 0, 100, 0, '%', 'Corta el volumen al ritmo. Al máximo convierte una nota larga en taca-taca.'],
  rev: ['Reverb', 0, 100, 0, '%', 'Espacio: de una pieza chica a una catedral. De más, aleja y ensucia.'],
  eco: ['Eco (delay)', 0, 100, 0, '%', 'Repeticiones que rebotan de un lado al otro al ritmo del tema.'],
  bombeo: ['Bombeo (sidechain)', 0, 100, 0, '%', 'Cuánto se agacha este sonido con cada bombo. En cero no se mueve.'],
  cede: ['Lugar a la voz', 0, 100, 0, '%', 'Cuánto se corre este sonido cuando alguien canta, para que la voz se entienda.'],
};
// Moduladores: cuantas vueltas dan por compas
const VUELTA = [[.125, '8 compases'], [.25, '4 compases'], [.5, '2 compases'], [1, '1 compás'], [2, '1/2'], [4, '1/4'], [6, '1/4 tresillo'], [8, '1/8'], [12, '1/8 tresillo'], [16, '1/16']];
const VEL = { wob: 4, fas: .25, trem: 8 };
const FX = { dist: 1, fas: 1, coro: 1, trem: 1 };                                      // se arman recien cuando se usan, para no cargar la compu
const LOG = new Set(['filtro', 'limpia']);
const db = x => 10 ** (x / 20);

// Valor de una curva [[compas, valor], ...] en un compas dado
function valor(pts, b, log) {
  const n = pts.length; if (b <= pts[0][0]) return pts[0][1]; if (b >= pts[n - 1][0]) return pts[n - 1][1];
  let i = 1; while (pts[i][0] < b) i++;
  const [a, x] = pts[i - 1], [c, y] = pts[i], f = c > a ? (b - a) / (c - a) : 1;
  return log ? x * (y / x) ** f : x + (y - x) * f;
}

function irReverb(ctx, seg = 3.6) {
  const n = SR * seg | 0, ir = ctx.createBuffer(2, n, SR); let s = 1234567;
  const az = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x3fffffff - 1; };
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0, e = 0;
    for (let i = 900; i < n; i++) { const t = (i - 900) / SR, k = .75 * Math.exp(-t * 1.1) + .08; lp += (az() - lp) * k;       // los agudos se apagan antes
      d[i] = lp * Math.exp(-6.9 * t / seg) * Math.min(1, t / .012); e += d[i] * d[i]; }
    const g = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= g; }
  return ir;
}

// Un canal puede ser una pista del tema o uno agregado a mano, que toma prestado el sonido de otra ("de")
const fte = (E, id) => E.p[id].de ?? id, idsDe = (INFO, E) => [...INFO.orden.filter(i => !E.q.includes(i)), ...E.ex];

// ---------- quiebres: lo que pasa antes de cada drop ----------
// Que se dispara y cuando, segun lo elegido en "Antes del drop". p: que pieza del juego. rampa: entra o sale de a poco
function eventos(INFO, E, id) {
  const o = [], f = fte(E, id), d = (E.p[id]?.d || 0) / 16;
  if (f === 'toma') return E.p[id].notas.map(([b, v, p, st, g, l]) => ({ b: b + d, tipo: 'pad', v, p, g, st, ...(l ? { hasta: b + d + l } : {}) })).filter(e => e.b < E.len);
  if (!INFO.sueltos) return o;
  for (const D of dropsDe(E)) {
    const x = E.tr[D], T = TRANS[x.t], a = D - T.largo;
    if (f === 'golpes') { for (const [t, p, g, st] of T.ev) o.push({ b: D + t, tipo: f, v: x.s, p, g, st }); o.push({ b: D, tipo: f, v: x.s, p: 4, g: 1, st: 0 }); }
    if (f === 'gtr_quiebre' && x.g !== 'no' && T.largo) o.push({ b: D - 4, tipo: 'guitarra', v: x.g, p: 0, g: 1, st: 0, desde: a, hasta: D - (T.ev.some(q => q[1] === 3 && q[0] === -.5) ? .52 : .03), largo: 4 });
    if (f === 'efectos') { const L = 6; o.push({ b: (T.largo ? a : D) - L, tipo: f, v: 'aire', p: 0, g: 1, st: 0, desde: Math.max(D - 8, (T.largo ? a : D) - L), largo: 6 }); if (T.aspira !== undefined) o.push({ b: D + T.aspira - 1.5, tipo: f, v: 'aire', p: 1, g: 1, st: 0, largo: 1.5 }); }
    if (f === 'redoble' && x.r !== 'no') { const ini = D - 8, fin = T.largo ? a : D - .25, n = Math.round((fin - ini) * 16); let s = 0; while (s < n) { const r = s / n; o.push({ b: ini + s / 16, tipo: f, v: x.r, p: r < .45 ? 0 : r < .8 ? 1 : 2, g: (.1 + .75 * r ** 1.5) * (s % 4 ? .8 : 1), st: 0 }); s += r < .5 ? 4 : r < .75 ? 2 : 1; }
      o.push({ b: fin, tipo: f, v: x.r, p: 2, g: .95, st: 0 }); }                          // el redoble termina en un golpe, no en el aire
  }
  if (d && f !== 'efectos') for (const e of o) { e.b += d; if (e.desde) e.desde += d; }
  return o.filter(e => (e.desde ?? e.b) >= 0 && e.b < E.len).sort((x, y) => x.b - y.b);
}
// Los silencios puestos a mano mas los de cada quiebre
const cortesDe = E => { const L = dropsDe(E).filter(D => TRANS[E.tr[D].t].largo).map(D => { const T = TRANS[E.tr[D].t]; return { a: D - T.largo, b: D, D, tr: true, eco: false, sola: E.tr[D].g !== 'no', deja: ['golpes', 'gtr_quiebre', 'efectos'], calla: T.calla }; }); return [...L, ...E.cortes]; };
// Cuanto tarda en irse cada sonido al empezar un corte, en segundos: lo sostenido se desvanece, lo que pega se corta corto
const SUAVE = { colchon: .4, coro: .4, sub: .15, sinte: .25, lead: .2, stab: .15, arpegio: .18, guitarra: .22, voz: .14, cortes: .2, piano: .35, redoble: .3, efectos: .2 };

function grafo(ctx, INFO, salida, crudo, medir) {
  const G = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const F = (tipo, f, q = .707) => { const b = ctx.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = q; return b; };
  const linea = (...n) => (n.reduce((a, b) => (a.connect(b), b)), n);
  const forma = fn => { const u = ctx.createBuffer(1, SR, SR), d = u.getChannelData(0); for (let i = 0; i < SR; i++) d[i] = fn(2 * Math.PI * i / SR); return u; };
  const ondas = { wob: forma(x => -(1 + Math.cos(x)) / 2), fas: forma(x => -Math.cos(x)), coro: forma(Math.sin), trem: forma(x => Math.tanh(3.5 * Math.sin(x)) / Math.tanh(3.5)) };
  const cd = new Float32Array(8193); for (let i = 0; i < 8193; i++) cd[i] = Math.tanh((i / 4096 - 1) * 8);
  const fabrica = {
    dist() { const a = G(.03), w = ctx.createWaveShaper(), z = G(4); w.curve = cd; w.oversample = '2x'; linea(a, w, z); return { in: a, out: z, a, z }; },
    fas(mod) { const a = G(), d = G(), w = G(0), z = G(), m = G(1900), et = [...Array(6)].map(() => F('allpass', 900, .6)); a.connect(d).connect(z); linea(a, ...et, w, z); mod.connect(m); for (const x of et) m.connect(x.detune); return { in: a, out: z, d, w }; },
    coro(mod) { const a = G(), d = G(), w = G(0), z = G(), me = ctx.createChannelMerger(2); a.connect(d).connect(z); me.connect(w).connect(z); [[.013, .0028], [.019, -.0034]].forEach(([t, k], i) => { const l = ctx.createDelay(.1), m = G(k); l.delayTime.value = t; mod.connect(m).connect(l.delayTime); a.connect(l); l.connect(me, 0, i); }); return { in: a, out: z, d, w }; },
    trem(mod) { const a = G(), m = G(0); mod.connect(m).connect(a.gain); return { in: a, out: a, a, m }; },
    wob(mod) { const m = G(0); mod.connect(m); return { m }; } };
  // Enchufa los efectos en uso entre la entrada y el ecualizador, siempre en el mismo orden
  function enchufar(T, k) {
    const mod = G(); T.fx[k] = { mod, ...fabrica[k](mod) }; if (k === 'wob') { T.fx.wob.m.connect(T.lp.detune); T.fx.wob.m.connect(T.lp2.detune); return; }
    T.e.disconnect(); let u = T.e; for (const q in FX) if (T.fx[q]) { T.fx[q].out.disconnect(); u.connect(T.fx[q].in); u = T.fx[q].out; } u.connect(T.hp);
  }
  function canal(destino) {
    const e = G(), hp = F('highpass', 20, 0), lp = F('lowpass', 20000, 0), lp2 = F('lowpass', 20000, 1.5), gr = F('lowshelf', 130), me = F('peaking', 1300, .8), ag = F('highshelf', 6000), ce = F('peaking', 2200, .6),
      co = ctx.createDynamicsCompressor(), po = G(), vo = G(), du = G(), mu = G();
    co.knee.value = 8; co.attack.value = .008; co.release.value = .14; co.threshold.value = 0; co.ratio.value = 1;
    linea(e, hp, lp, lp2, gr, me, ag, ce, co, po, vo, du, mu, destino);
    return { e, hp, lp, lp2, gr, me, ag, ce, co, po, vo, du, mu, ult: {}, fx: {}, lfo: {}, destino };
  }
  const fin = G(), master = canal(fin), bus = master.e, r = { ctx, tr: { master }, fin };
  if (crudo) fin.connect(salida); else {
    const pega = ctx.createDynamicsCompressor(); pega.threshold.value = -12; pega.ratio.value = 1.8; pega.attack.value = .03; pega.release.value = .2; pega.knee.value = 10;
    const sat = ctx.createWaveShaper(), n = 2049, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 2, a = Math.abs(x); c[i] = Math.sign(x) * (a < .6 ? a : .6 + .32 * Math.tanh((a - .6) / .32)); }
    sat.curve = c; sat.oversample = '4x';
    linea(fin, G(.95), pega, G(.5), sat, G(.87), salida);
  }
  const revIn = G(), con = ctx.createConvolver(); con.normalize = false; con.buffer = irReverb(ctx); r.revOut = G(.9);
  r.cola = [G(), G()]; linea(revIn, F('highpass', 260), con, r.cola[0], r.revOut, bus);
  const ecoIn = G(), a = ctx.createDelay(2), b = ctx.createDelay(2), fb = G(.42), mezcla = ctx.createChannelMerger(2); r.del = [a, b];
  linea(ecoIn, F('highpass', 350), F('lowpass', 5000), a, b, fb, a); a.connect(mezcla, 0, 0); b.connect(mezcla, 0, 1); r.ecoOut = G(.8); linea(mezcla, r.cola[1], r.ecoOut, bus);
  const recta = ctx.createDelay(.1); recta.delayTime.value = DEMORA; recta.connect(bus);     // el compresor del grupo demora 6 ms: lo suelto espera lo mismo
  const alta = id => { const t = r.tr[id] = canal(id[0] === 'g' && +id.slice(1) ? bus : recta); t.rev = G(0); t.eco = G(0); t.mu.connect(t.rev).connect(revIn); t.mu.connect(t.eco).connect(ecoIn); if (medir) { t.an = ctx.createAnalyser(); t.an.fftSize = 2048; t.mu.connect(t.an); } return t; };
  const mandar = (t, d) => { if (t.destino !== d) { t.mu.disconnect(t.destino); t.mu.connect(d); t.destino = d; } };
  r.enchufar = enchufar; r.ondas = ondas; r.firma = '';
  r.agrupar = (gr, ids) => {                                                                   // cada grupo es un canal mas, entre los suyos y el master
    const f = JSON.stringify([ids, gr.map(x => [x.id, x.ids])]); if (f === r.firma) return; r.firma = f;
    for (const i of [...ids, ...gr.map(x => x.id)]) if (!r.tr[i]) alta(i);
    for (const id of ids) { const x = gr.find(q => q.ids.includes(id)); mandar(r.tr[id], x ? r.tr[x.id].e : recta); }
    for (const id in r.tr) if (id !== 'master' && !ids.includes(id) && !gr.some(x => x.id === id)) { const t = r.tr[id]; t.mu.disconnect(); for (const k in t.lfo) try { t.lfo[k].s.stop(); } catch { } delete r.tr[id]; }
  };
  return r;
}

// Escribe en el grafo los valores de todas las curvas en el instante t (compas b)
function aplicar(g, E, INFO, t, b, ya) {
  g.agrupar(E.gr, idsDe(INFO, E)); const de = {}; for (const x of E.gr) for (const i of x.ids) de[i] = x.id;
  const solo = Object.values(E.p).some(x => x.s), rv = E.bpm / 240, tau = ya ? .001 : .012;
  const vb = E.q.includes('voz') || E.p.voz.m ? -1 : fuenteEn(E, 'voz', b), canta = vb < 0 ? 0 : +(INFO.vozenv[Math.min(INFO.vozenv.length - 1, Math.floor(vb * 16))] || 0) / 9;
  // Silencios: en ese tramo solo suena lo que esta en "deja". Se reabre 40 ms antes para no comerse el golpe que sigue
  const CT = cortesDe(E), C = CT.find(x => b >= x.a && b < x.b - .02), hueco = !!C?.tr && C.calla.some(([x, y]) => b >= C.D + x && b < C.D + y - .02), mudo = +(!!C && (!C.deja.length || (hueco && !C.sola)));
  const lanza = CT.some(x => x.tr && b >= x.a - .3 && b < x.a), sube = C?.tr ? Math.max(0, valor(E.p.master.c.vol, C.D) - valor(E.p.master.c.vol, b) - 1) : 0;     // lanza: la ultima palabra se va con eco. sube: en el quiebre los golpes no quedan tapados por la bajada del master
  if (g.mudo !== mudo) { g.mudo = mudo; for (const x of g.cola) x.gain.setTargetAtTime(1 - mudo, t, mudo ? C.seco ? .04 : hueco ? .14 : .3 : .02); }
  const set = (T, k, par, v, lento) => { const u = T.ult[k]; if (u === undefined || Math.abs(u - v) > Math.abs(u) * .002 + 1e-5) { par.setTargetAtTime(v, t, ya ? tau : lento ?? tau); T.ult[k] = v; } };
  for (const id in g.tr) {
    const T = g.tr[id], p = E.p[id], v = k => valor(p.c[k], b, LOG.has(k));
    for (const k of ['dist', 'wob', 'fas', 'coro', 'trem']) {
      if (!T.fx[k]) { if (!p.c[k].some(q => q[1] > 0)) continue; g.enchufar(T, k); }
      const a = v(k) / 100, X = T.fx[k], s_ = (n, par, x) => set(T, k + n, par, x);
      if (k === 'dist') { const d = .25 * 120 ** a; s_(1, X.a.gain, d / 8); s_(2, X.z.gain, .13 / Math.tanh(d * .13)); continue; }
      if (k === 'wob') s_(1, X.m.gain, 5400 * a); else if (k === 'trem') { s_(1, X.a.gain, 1 - a / 2); s_(2, X.m.gain, a / 2); } else if (k === 'fas') { s_(1, X.d.gain, 1 - a / 2); s_(2, X.w.gain, a / 2); } else { s_(1, X.d.gain, 1 - .3 * a); s_(2, X.w.gain, .75 * a); }
      const hz = k === 'coro' ? .6 : p.r[k] * rv, L = T.lfo[k];                          // el modulador arranca en fase con el compas
      if (ya || !L || L.hz !== hz) { if (L) try { L.s.stop(t); } catch { } const s = g.ctx.createBufferSource(); s.buffer = g.ondas[k]; s.loop = true; s.playbackRate.value = hz; s.connect(X.mod); s.start(t, ((b / rv * hz) % 1 + 1) % 1); T.lfo[k] = { s, hz }; }
    }
    const f = v('filtro'), c = v('comp') / 100, umbral = c ? -8 - 28 * c : 0, razon = 1 + 5 * c, fu = fte(E, id), vol = v('vol') + (C?.tr && (fu === 'golpes' || fu === 'gtr_quiebre') && v('vol') > -39.9 ? sube : 0);
    set(T, 'hp', T.hp.frequency, C && id === 'master' ? 20 : v('limpia')); set(T, 'lp', T.lp.frequency, f); set(T, 'lp2', T.lp2.frequency, f);
    set(T, 'gr', T.gr.gain, v('graves')); set(T, 'me', T.me.gain, v('medios')); set(T, 'ag', T.ag.gain, v('agudos'));
    set(T, 'co', T.co.threshold, umbral); set(T, 'ra', T.co.ratio, razon);
    set(T, 'po', T.po.gain, db(umbral * (1 - 1 / razon) * .32));                       // el navegador sube solo al comprimir: se compensa
    set(T, 'vo', T.vo.gain, vol <= -39.9 ? 0 : db(vol));
    const es = E.gr.some(x => x.id === id), queda = C && !es && id !== 'master' && C.deja.includes(fu) && !(hueco && fu === 'golpes');
    set(T, 'mu', T.mu.gain, id === 'master' ? 1 : (C && !es && !queda) || p.m || (solo && !p.s && !E.p[de[id]]?.s && !es) ? 0 : 1, C && !queda && !C.seco ? hueco && fu === 'golpes' ? .1 : SUAVE[fu] ?? .03 : undefined);
    if (id !== 'master') { set(T, 'ce', T.ce.gain, fu === 'voz' ? 0 : -10 * canta * v('cede') / 100);
      const P = E.p[de[id]], vg = P ? valor(P.c.vol, b) : 0, q = P?.m || vg <= -39.9 ? 0 : db(vg);    // si el grupo baja, su reverb y su eco tambien
      set(T, 'rev', T.rev.gain, (v('rev') / 100) ** 1.5 * 1.3 * q); set(T, 'eco', T.eco.gain, Math.max((v('eco') / 100) ** 1.5, queda && C.eco ? .5 : lanza && fu === 'voz' ? .75 : 0) * q); }
  }
  const d = 3 * 60 / E.bpm / 4; if (g.dl !== d) { g.dl = d; for (const x of g.del) x.delayTime.setValueAtTime(d, t); }
}

// El bombo agacha a los demas: baja en 3 ms y vuelve antes del golpe siguiente
function bombear(g, E, t, b, r) {
  if (!E.sc) return; t += DEMORA - .004;
  const baja = (par, k) => { par.setTargetAtTime(1 - k, t + .004, .0025); par.setTargetAtTime(1, t + .055 / r, .085 / r); };
  for (const id in g.tr) if (id !== 'master') { const k = valor(E.p[id].c.bombeo, b) / 100; if (k > .01) baja(g.tr[id].du.gain, k); }
  baja(g.revOut.gain, .5); baja(g.ecoOut.gain, .4);
}

// En que momentos pega el bombo (en compases del tema): de ahi sale el sidechain
let gcl = '', gli = []; function golpesDe(INFO, E) {
  const p = E.p.kick, f = JSON.stringify([p.clips, p.v, p.d, E.len, E.q.includes('kick')]); if (f === gcl) return gli; gcl = f;
  const G = INFO.variantes.kick?.[p.v]?.golpes ?? INFO.golpes; return gli = clipsDe(E, 'kick').flatMap(([t, l, s]) => G.map(q => q / 4).filter(q => q >= s - 1e-6 && q < s + l - 1e-6).map(q => t + q - s + (p.d || 0) / 16)).sort((a, b) => a - b);
}
const cache = new Map(), archivos = new Map();
const alt = (INFO, E, id) => INFO.variantes[fte(E, id)]?.[E.p[id].v], porTono = (x, t) => x && !Array.isArray(x) && typeof x === 'object' ? x[t] : x;
const elegida = (INFO, E, id) => alt(INFO, E, id) ? E.p[id].v : 'orig';
const ganancia = (INFO, E, id) => { const x = alt(INFO, E, id); return x ? porTono(x.gan, E.tono) : INFO.gan.ritmo[fte(E, id)] ?? INFO.gan['t' + E.tono][fte(E, id)]; };
function recordar(m, key, hacer, tope) {                                                // guarda lo ultimo usado y olvida lo mas viejo
  if (m.has(key)) { const v = m.get(key); m.delete(key); m.set(key, v); return v; }
  const pr = hacer(); pr.catch(() => m.delete(key)); m.set(key, pr); while (m.size > tope) m.delete(m.keys().next().value); return pr;
}
let CARPETA = 'audio/';
const bajar = ruta => recordar(archivos, ruta, () => fetch(CARPETA + ruta, { cache: 'no-cache' }).then(r => { if (!r.ok) throw Error('No se pudo bajar el audio (' + r.status + ')'); return r.arrayBuffer(); }), 26);
let deco; function decodificar(ruta, [a, n]) { deco ??= new OfflineAudioContext(2, 1, SR); return recordar(cache, ruta + a, () => bajar(ruta).then(b => deco.decodeAudioData(b.slice(a, a + n))), 90); }
// Pedazos de audio que suenan en el bloque k del tema. Cada uno sale de un bloque grabado (kb)
function trozos(E, id, k) {
  const a = k * BLOQUE, L = clipsDe(E, id), o = [];
  for (const [t, l, s] of cortarClips(L, a, Math.min(a + BLOQUE, E.len))) for (let x = 0; x < l - 1e-6;) { const kb = Math.floor((s + x) / BLOQUE + 1e-6), n = Math.min(l - x, (kb + 1) * BLOQUE - s - x), T = a + t + x; o.push({ t: T, l: n, s: s + x, kb, ini: L.some(c => Math.abs(c[0] - T) < 1e-6), fin: L.some(c => Math.abs(c[0] + c[1] - T - n) < 1e-6) }); x += n; }
  return o;
}
async function traer(INFO, E, k, solo) {                                                // baja y decodifica un bloque de 4 compases (o un solo sonido del bloque)
  const o = {};
  await Promise.all((solo ? [solo] : idsDe(INFO, E)).filter(id => fte(E, id) !== 'toma').map(async id => {
    const f = fte(E, id), x = alt(INFO, E, id), gr = INFO.gan.ritmo[f] !== undefined ? 'ritmo' : 't' + E.tono, d = (E.p[id].d || 0) / 16;
    const L = await Promise.all(trozos(E, id, k).map(async z => { const q = x ? porTono(x.idx, E.tono)[z.kb] : INFO.bloques[gr][z.kb]?.[f]; if (!q) return;
      return { ...z, t: z.t + d, buf: await decodificar(x ? `x-${f}-${E.p[id].v}${Array.isArray(x.idx) ? '' : '_' + E.tono}.mp3` : `${gr}-${String(q[2] ?? z.kb >> 2).padStart(2, '0')}.mp3`, q) }; }));
    if (L.some(Boolean)) o[id] = L.filter(Boolean); }));
  for (const id of solo ? [solo] : idsDe(INFO, E)) {                                     // las piezas sueltas que arrancan en este bloque
    const L = eventos(INFO, E, id).filter(e => { const b = Math.max(e.b, e.desde ?? 0); return b >= k * BLOQUE && b < (k + 1) * BLOQUE; }); if (!L.length) continue;
    o[id + '#'] = await Promise.all(L.map(async e => { const [b1, b2] = e.v.split('/'), pad = e.tipo === 'pad' && !b2, d = pad ? INFO.pads[b1] : e.tipo === 'pad' ? INFO.sueltos[b1][b2] : INFO.sueltos[e.tipo][e.v], t = Array.isArray(d.idx) ? '' : '_' + E.tono; return { ...e, st: e.st + (e.tipo === 'golpes' || b1 === 'golpes' || d.raiz ? E.tono : 0), gan: d.gan ?? -9, buf: await decodificar(pad ? `p-${b1}${t}.mp3` : `s-${e.tipo === 'pad' ? b1 : e.tipo}-${b2 ?? e.v}${t}.mp3`, (t ? d.idx[E.tono] : d.idx)[e.p]) }; })); }
  return o;
}

// Pone a sonar un bloque. bar0/t0: que compas suena en que instante. Los bloques se funden 10 ms entre si.
function sonar(g, INFO, E, bufs, k, t0, bar0, r) {
  const BAR = 240 / INFO.bpm, X = .005, out = [];
  for (const id in bufs) {
    if (id.endsWith('#')) {
      const T = g.tr[id.slice(0, -1)]; if (!T) continue;
      for (const e of bufs[id]) {
        const f = r * 2 ** (e.st / 12), s = g.ctx.createBufferSource(), v = g.ctx.createGain(), b0 = e.b, aT = b => (b - bar0) * BAR / r + t0, dur = e.largo ? e.largo * BAR / r : (e.buf.duration - MP3) / f, V = db(e.gan) * e.g;
        let t = aT(b0), off = MP3; const ini = Math.max(t, e.desde ? aT(e.desde) : t, t0, g.ctx.currentTime), fin = Math.min(t + dur, e.hasta ? aT(e.hasta) : 1e9); if (ini >= fin - .02) continue; off += (ini - t) * f;
        s.buffer = e.buf; s.playbackRate.value = f; s.connect(v).connect(T.e); if (ini > t + .001) { v.gain.setValueAtTime(0, ini); v.gain.linearRampToValueAtTime(V, ini + .03); } else v.gain.setValueAtTime(V, ini);
        if (e.hasta) { v.gain.setValueAtTime(V, Math.max(ini + .03, fin - .06)); v.gain.linearRampToValueAtTime(0, Math.max(ini + .04, fin)); }
        s.start(ini, off); s.stop(fin + .02); s.pid = id.slice(0, -1); s.sal = v; out.push(s); s.onended = () => { s.disconnect(); v.disconnect(); };
      } continue;
    }
    if (!g.tr[id]) continue;
    const V = db(ganancia(INFO, E, id));
    for (const z of bufs[id]) {
      const s = g.ctx.createBufferSource(), v = g.ctx.createGain(), i0 = (z.t - bar0) * BAR / r + t0, f0 = i0 + z.l * BAR / r; s.buffer = z.buf; s.playbackRate.value = r; s.connect(v).connect(g.tr[id].e);
      const pre = z.ini ? 2 * X : X, pos = z.fin ? 0 : X; let t = i0 - pre, off = INFO.margen + MP3 + (z.s - z.kb * BLOQUE) * BAR - pre * r; const ya = Math.max(t0, g.ctx.currentTime); if (t < ya) { off += (ya - t) * r; t = ya; }     // si el pedazo empieza en un corte, el golpe entra entero
      if (t >= f0) continue; const h = Math.max(t + 2 * X, f0 + pos - 2 * X);
      v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(V, t + 2 * X); v.gain.setValueAtTime(V, h); v.gain.linearRampToValueAtTime(0, h + 2 * X);
      s.start(t, off); s.stop(h + 3 * X); s.pid = id; s.sal = v; out.push(s); s.onended = () => { s.disconnect(); v.disconnect(); };
    }
  }
  return out;
}

// Exporta compases [a, b) con la mezcla E. Va por tramos para no llenar la memoria.
async function exportar(INFO, E, a, b, avance = () => { }, crudo = false) {
  const BAR = 240 / INFO.bpm, r = E.bpm / INFO.bpm, S = BAR / r, TR = 16, PRE = 4, F = .01, nf = Math.round(F * SR);
  const total = Math.round((b - a) * S * SR), L = new Float32Array(total), R = new Float32Array(total);
  for (let x = a; x < b; x += TR) {
    const p = Math.max(0, x - PRE), y = Math.min(b, x + TR), ctx = new OfflineAudioContext(2, Math.ceil(((y - p) * S + F) * SR), SR), g = grafo(ctx, INFO, ctx.destination, crudo);
    aplicar(g, E, INFO, 0, p, true);
    for (let t = .02; t < (y - p) * S + F; t += .02) aplicar(g, E, INFO, t, p + t / S);
    for (const q of golpesDe(INFO, E)) if (q >= p && q < y + .02) bombear(g, E, (q - p) * S, q, r);
    for (let k = Math.floor(p / BLOQUE); k * BLOQUE < Math.min(y + .1, E.len); k++) sonar(g, INFO, E, await traer(INFO, E, k), k, 0, p, r);
    const o = await ctx.startRendering(), o0 = Math.round((x - p) * S * SR), d0 = Math.round((x - a) * S * SR), n = Math.min(Math.round((y - x) * S * SR) + nf, total - d0);
    [L, R].forEach((D, c) => { const s = o.getChannelData(c); for (let i = 0; i < n && o0 + i < s.length; i++) { const w = x === a || i >= nf ? 1 : i / nf; D[d0 + i] = D[d0 + i] * (1 - w) + s[o0 + i] * w; } });
    avance((y - a) / (b - a)); await new Promise(z => setTimeout(z));
  }
  return [L, R];
}
