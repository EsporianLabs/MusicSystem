// Motor de mezcla. El mismo codigo suena en vivo y exporta, asi lo que se escucha es lo que sale.
const SR = 44100, BLOQUE = 4;
// id: [nombre, minimo, maximo, neutro, tipo, ayuda]
const PARAM = {
  vol: ['Volumen', -40, 9, 0, 'dB', 'Qué tan fuerte suena. Una curva que sube de a poco hace que el sonido entre suave.'],
  filtro: ['Filtro', 80, 20000, 20000, 'Hz', 'Tapa el brillo. Abajo suena como detrás de una pared; subirlo de a poco crea tensión.'],
  limpia: ['Corte de graves', 20, 3000, 20, 'Hz', 'Saca el peso de abajo. Subirlo antes de un drop hace que el golpe pegue más.'],
  graves: ['Graves', -18, 12, 0, 'dB', 'Cuerpo y peso.'],
  medios: ['Medios', -18, 12, 0, 'dB', 'Presencia. Mucho suena a teléfono, poco suena lejano.'],
  agudos: ['Agudos', -18, 12, 0, 'dB', 'Brillo y aire.'],
  comp: ['Compresión', 0, 100, 0, '%', 'Empareja lo fuerte con lo suave. Suena más denso y pegado; de más, suena aplastado.'],
  rev: ['Reverb', 0, 100, 0, '%', 'Espacio: de una pieza chica a una catedral. De más, aleja y ensucia.'],
  eco: ['Eco (delay)', 0, 100, 0, '%', 'Repeticiones que rebotan de un lado al otro al ritmo del tema.'],
  bombeo: ['Bombeo (sidechain)', 0, 100, 0, '%', 'Cuánto se agacha este sonido con cada bombo. En cero no se mueve.'],
  cede: ['Lugar a la voz', 0, 100, 0, '%', 'Cuánto se corre este sonido cuando alguien canta, para que la voz se entienda.'],
};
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

function grafo(ctx, INFO, ids, salida, crudo) {
  const G = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const F = (tipo, f, q = .707) => { const b = ctx.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = q; return b; };
  const linea = (...n) => (n.reduce((a, b) => (a.connect(b), b)), n);
  function canal(destino) {
    const e = G(), hp = F('highpass', 20, 0), lp = F('lowpass', 20000, 0), lp2 = F('lowpass', 20000, 1.5), gr = F('lowshelf', 130), me = F('peaking', 1300, .8), ag = F('highshelf', 6000), ce = F('peaking', 2200, .6),
      co = ctx.createDynamicsCompressor(), po = G(), vo = G(), du = G(), mu = G();
    co.knee.value = 8; co.attack.value = .008; co.release.value = .14; co.threshold.value = 0; co.ratio.value = 1;
    linea(e, hp, lp, lp2, gr, me, ag, ce, co, po, vo, du, mu, destino);
    return { e, hp, lp, lp2, gr, me, ag, ce, co, po, vo, du, mu, ult: {} };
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
  linea(revIn, F('highpass', 260), con, r.revOut, bus);
  const ecoIn = G(), a = ctx.createDelay(2), b = ctx.createDelay(2), fb = G(.42), mezcla = ctx.createChannelMerger(2); r.del = [a, b];
  linea(ecoIn, F('highpass', 350), F('lowpass', 5000), a, b, fb, a); a.connect(mezcla, 0, 0); b.connect(mezcla, 0, 1); r.ecoOut = G(.8); linea(mezcla, r.ecoOut, bus);
  for (const id of ids) { const t = r.tr[id] = canal(bus); t.rev = G(0); t.eco = G(0); t.mu.connect(t.rev).connect(revIn); t.mu.connect(t.eco).connect(ecoIn); }
  return r;
}

// Escribe en el grafo los valores de todas las curvas en el instante t (compas b)
function aplicar(g, E, INFO, t, b, ya) {
  const solo = Object.values(E.p).some(x => x.s), tau = ya ? .001 : .012;
  const canta = +(INFO.vozenv[Math.max(0, Math.min(INFO.vozenv.length - 1, Math.floor(b * 16)))] || 0) / 9;
  const ganancias = { ...INFO.gan.ritmo, ...INFO.gan['t' + E.tono] };
  const set = (T, k, par, v) => { const u = T.ult[k]; if (u === undefined || Math.abs(u - v) > Math.abs(u) * .002 + 1e-5) { par.setTargetAtTime(v, t, tau); T.ult[k] = v; } };
  for (const id in g.tr) {
    const T = g.tr[id], p = E.p[id], v = k => valor(p.c[k], b, LOG.has(k));
    if (id !== 'master') set(T, 'e', T.e.gain, db(ganancias[id]));
    const f = v('filtro'), c = v('comp') / 100, umbral = c ? -8 - 28 * c : 0, razon = 1 + 5 * c, vol = v('vol');
    set(T, 'hp', T.hp.frequency, v('limpia')); set(T, 'lp', T.lp.frequency, f); set(T, 'lp2', T.lp2.frequency, f);
    set(T, 'gr', T.gr.gain, v('graves')); set(T, 'me', T.me.gain, v('medios')); set(T, 'ag', T.ag.gain, v('agudos'));
    set(T, 'co', T.co.threshold, umbral); set(T, 'ra', T.co.ratio, razon);
    set(T, 'po', T.po.gain, db(umbral * (1 - 1 / razon) * .32));                       // el navegador sube solo al comprimir: se compensa
    set(T, 'vo', T.vo.gain, vol <= -39.9 ? 0 : db(vol));
    set(T, 'mu', T.mu.gain, id === 'master' ? 1 : (p.m || (solo && !p.s)) ? 0 : 1);
    if (id !== 'master') { set(T, 'ce', T.ce.gain, id === 'voz' ? 0 : -10 * canta * v('cede') / 100);
      set(T, 'rev', T.rev.gain, (v('rev') / 100) ** 1.5 * 1.3); set(T, 'eco', T.eco.gain, (v('eco') / 100) ** 1.5); }
  }
  const d = 3 * 60 / E.bpm / 4; if (g.dl !== d) { g.dl = d; for (const x of g.del) x.delayTime.setValueAtTime(d, t); }
}

// El bombo agacha a los demas: baja en 3 ms y vuelve antes del golpe siguiente
function bombear(g, E, t, b, r) {
  if (!E.sc) return;
  const baja = (par, k) => { par.setTargetAtTime(1 - k, t + .004, .0025); par.setTargetAtTime(1, t + .055 / r, .085 / r); };
  for (const id in g.tr) if (id !== 'master') { const k = valor(E.p[id].c.bombeo, b) / 100; if (k > .01) baja(g.tr[id].du.gain, k); }
  baja(g.revOut.gain, .5); baja(g.ecoOut.gain, .4);
}

const cache = new Map(), archivos = new Map();
function archivo(gr, n) {                                                               // cada archivo trae 16 compases
  const key = `audio/${gr}-${String(n).padStart(2, '0')}.mp3`; if (!archivos.has(key)) { const p = fetch(key).then(r => { if (!r.ok) throw Error('No se pudo bajar el audio (' + r.status + ')'); return r.arrayBuffer(); }); p.catch(() => archivos.delete(key)); archivos.set(key, p); while (archivos.size > 6) archivos.delete(archivos.keys().next().value); }
  return archivos.get(key);
}
function traer(INFO, tono, k) {                                                         // baja y decodifica un bloque de 4 compases
  const uno = gr => { const key = gr + '_' + k; if (cache.has(key)) { const v = cache.get(key); cache.delete(key); cache.set(key, v); return v; }
    const pr = (async () => { const buf = await archivo(gr, k >> 2), dec = new OfflineAudioContext(2, 1, SR), o = {};
      await Promise.all(Object.entries(INFO.bloques[gr][k]).map(async ([id, [a, n]]) => { o[id] = await dec.decodeAudioData(buf.slice(a, a + n)); })); return o; })();
    pr.catch(() => cache.delete(key)); cache.set(key, pr); while (cache.size > 10) cache.delete(cache.keys().next().value); return pr; };
  return Promise.all([uno('ritmo'), uno('t' + tono)]).then(([a, b]) => ({ ...a, ...b }));
}

// Pone a sonar un bloque. bar0/t0: que compas suena en que instante. Los bloques se funden 10 ms entre si.
function sonar(g, INFO, bufs, k, t0, bar0, r) {
  const BAR = 240 / INFO.bpm, X = .005, out = [], ini = (k * BLOQUE - bar0) * BAR / r + t0, fin = ini + BLOQUE * BAR / r;
  for (const id in bufs) {
    const s = g.ctx.createBufferSource(), v = g.ctx.createGain(); s.buffer = bufs[id]; s.playbackRate.value = r; s.connect(v).connect(g.tr[id].e);
    let t = ini - X, off = INFO.margen - X * r; if (t < t0) { off += (t0 - t) * r; t = t0; }
    if (g.ctx.currentTime > t) { off += (g.ctx.currentTime - t) * r; t = g.ctx.currentTime; }
    if (t >= fin) continue;
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(1, t + 2 * X); v.gain.setValueAtTime(1, Math.max(t + 2 * X, fin - X)); v.gain.linearRampToValueAtTime(0, Math.max(t + 2 * X, fin - X) + 2 * X);
    s.start(t, off); s.stop(fin + X); out.push(s); s.onended = () => { s.disconnect(); v.disconnect(); };
  }
  return out;
}

// Exporta compases [a, b) con la mezcla E. Va por tramos para no llenar la memoria.
async function exportar(INFO, E, a, b, avance = () => { }, crudo = false) {
  const BAR = 240 / INFO.bpm, r = E.bpm / INFO.bpm, S = BAR / r, TR = 16, PRE = 4, ids = INFO.orden, F = .01, nf = Math.round(F * SR);
  const total = Math.round((b - a) * S * SR), L = new Float32Array(total), R = new Float32Array(total);
  for (let x = a; x < b; x += TR) {
    const p = Math.max(0, x - PRE), y = Math.min(b, x + TR), ctx = new OfflineAudioContext(2, Math.ceil(((y - p) * S + F) * SR), SR), g = grafo(ctx, INFO, ids, ctx.destination, crudo);
    aplicar(g, E, INFO, 0, p, true);
    for (let t = .02; t < (y - p) * S + F; t += .02) aplicar(g, E, INFO, t, p + t / S);
    for (const q of INFO.golpes) if (q / 4 >= p && q / 4 < y + .02) bombear(g, E, (q / 4 - p) * S, q / 4, r);
    for (let k = Math.floor(p / BLOQUE); k * BLOQUE < Math.min(y + .1, INFO.compases); k++) sonar(g, INFO, await traer(INFO, E.tono, k), k, 0, p, r);
    const o = await ctx.startRendering(), o0 = Math.round((x - p) * S * SR), d0 = Math.round((x - a) * S * SR), n = Math.min(Math.round((y - x) * S * SR) + nf, total - d0);
    [L, R].forEach((D, c) => { const s = o.getChannelData(c); for (let i = 0; i < n && o0 + i < s.length; i++) { const w = x === a || i >= nf ? 1 : i / nf; D[d0 + i] = D[d0 + i] * (1 - w) + s[o0 + i] * w; } });
    avance((y - a) / (b - a)); await new Promise(z => setTimeout(z));
  }
  return [L, R];
}
