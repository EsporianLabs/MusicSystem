/* Motor de sonido. El mismo código suena en vivo y exporta: cambia solo el contexto (en vivo u "offline").
   M = new Motor(ctx, P, banco)   P: proyecto   banco: da los audios ya listos. */
const espec = (p, k) => p[k];
const norm = (s, v) => s[4] == 'log' ? Math.log(v / s[1]) / Math.log(s[2] / s[1]) : (v - s[1]) / (s[2] - s[1]);
const desnorm = (s, u) => { u = Math.max(0, Math.min(1, u)); const v = s[4] == 'log' ? s[1] * (s[2] / s[1]) ** u : s[1] + u * (s[2] - s[1]); return s[4] == 'ent' ? Math.round(v) : v; };
const automatizable = s => !Array.isArray(s[1]) && s[1] != 'pasos';
const aGan = d => 10 ** (d / 20), fader = v => v <= 0 ? 0 : 1.9953 * v * v, faderDb = v => v <= 0 ? -Infinity : 40 * Math.log10(v) + 6, dbFader = d => 10 ** ((d - 6) / 40);

/* ---------- ondas y curvas ---------- */
const ARM = { sierra: k => 1 / k, cuadrada: k => k % 2 ? 1 / k : 0, triangulo: k => k % 2 ? (k % 4 == 1 ? 1 : -1) / k / k : 0, seno: k => k == 1 ? 1 : 0, pulso: k => Math.sin(Math.PI * k * .14) / k * 1.4, organo: k => ({ 1: .7, 2: .8, 3: .5, 4: .6, 6: .35, 8: .4 })[k] || 0, vidrio: k => ({ 1: .8, 4: .35, 7: .2, 11: .1 })[k] || 0, hueca: k => k % 2 ? 1 / k / k * (k > 1 ? 2 : 1) : 0, voz: k => Math.exp(-(((k - 3.5) / 2.2) ** 2)) * .5 + Math.exp(-(((k - 11) / 2.5) ** 2)) * .22 + (k == 1 ? .5 : 0) };
const ondas = new WeakMap();
function onda(ctx, t, f) { let m = ondas.get(ctx); if (!m) ondas.set(ctx, m = {}); return m[t + f] ||= (() => { const N = 256, re = new Float32Array(N), im = new Float32Array(N); for (let k = 1; k < N; k++) { const a = ARM[t](k) * .6; re[k] = a * Math.sin(k * f * .9); im[k] = a * Math.cos(k * f * .9); } return ctx.createPeriodicWave(re, im, { disableNormalization: true }); })(); }
const curva = f => { const n = 4097, c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = f(i / (n - 1) * 2 - 1); return c; };
const CURVAS = { suave: curva(x => Math.tanh(1.2 * x) / Math.tanh(1.2)), valvula: curva(x => { const y = x + .18 * (1 - x * x) - .18; return y < 0 ? -1.05 * (1 - Math.exp(2.2 * y)) : 1 - Math.exp(-3 * y) * .95 - .05; }), duro: curva(x => { const y = Math.max(-1, Math.min(1, 3 * x)); return 1.5 * (y - y ** 3 / 3); }), pliegue: curva(x => Math.sin(4.5 * x)), ampli: curva(x => Math.tanh(4 * x + .3) - Math.tanh(.3)), master: curva(x => { const a = Math.abs(2 * x); return Math.sign(x) * (a < .6 ? a : .6 + .32 * Math.tanh((a - .6) / .32)) / 1.6; }) };
for (const i of [0, 1]) { const l = i ? -1 : 1; Object.assign(CURVAS, { ['itd' + i]: curva(x => Math.max(0, x * l) * .00062), ['ild' + i]: curva(x => Math.SQRT2 * Math.cos((x * l * .86 + 1) * Math.PI / 4)), ['som' + i]: curva(x => -2000 * Math.max(0, x * l)) }); }
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const irs = new Map();
function impulso(ctx, tipo, tam, pre) {
  const cl = [ctx.sampleRate, tipo, tam.toFixed(2), pre.toFixed(3)].join(); let b = irs.get(cl); if (b) return b;
  const sr = ctx.sampleRate, n = Math.ceil(Math.min(14, tam * 1.15) * sr), p = Math.round(pre * sr), T = { sala: [.35, .012, .5], hall: [.55, .03, .35], placa: [.8, .002, .6], catedral: [.4, .08, .22], tunel: [.12, .05, .12], reversa: [.5, .01, .4] }[tipo];
  b = new AudioBuffer({ numberOfChannels: 2, length: n + p, sampleRate: sr });
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c), r = rnd(1234 + c * 777), at = T[1] * sr; let l1 = 0, l2 = 0, e = 0;
    for (let i = 0; i < n; i++) { const t = i / sr, u = t / tam, g = Math.exp(-6.9 * u) * Math.min(1, i / at), co = T[2] * Math.exp(-3.2 * u * (1 - T[0])) + .02, x = r() * 2 - 1; l1 += co * (x - l1); l2 += co * (l1 - l2); d[p + i] = (l2 / Math.sqrt(co) * .8 + (tipo == 'placa' || tipo == 'sala' ? .25 * x * Math.exp(-14 * u) : 0)) * g; }
    if (tipo == 'sala' || tipo == 'hall') for (let k = 0; k < 9; k++) { const i = Math.round((.006 + .055 * r() * Math.min(1.6, tam)) * sr); if (p + i < d.length) d[p + i] += (r() > .5 ? 1 : -1) * (.9 - k * .08); }
    if (tipo == 'reversa') { d.subarray(p).reverse(); for (let i = 0; i < 400; i++) d[d.length - 1 - i] *= i / 400; }
    for (let i = p; i < d.length; i++) e += d[i] * d[i]; e = 1 / Math.sqrt(e); for (let i = p; i < d.length; i++) d[i] *= e;
  }
  if (irs.size > 40) irs.delete(irs.keys().next().value); irs.set(cl, b); return b;
}

/* ---------- efectos ---------- */
const N_ = (ctx, t, o = {}) => { const n = ctx['create' + t](...(o.a || [])); for (const k in o) if (k != 'a') n[k]?.setValueAtTime ? n[k].value = o[k] : n[k] = o[k]; return n; };
const cad = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n.at(-1); };
/** Seco + procesado. Con mezcla en 100% el seco queda en cero. */
function mezclar(ctx, ent, moj) { const sal = N_(ctx, 'Gain'), s = N_(ctx, 'Gain'), m = N_(ctx, 'Gain'); cad(ent, s, sal); cad(moj, m, sal); return { sal, mez: [[s.gain, v => Math.min(1, 2 - 2 * v)], [m.gain, v => Math.min(1, 2 * v)]] }; }
const comp = (ctx, o) => { const c = ctx.createDynamicsCompressor(); c.knee.value = o.knee ?? 6; return c; };
const CREA = {
  eq(ctx, p) { const f = (type, q = .707) => N_(ctx, 'BiquadFilter', { type, Q: q }), hp = f('highpass', 0), hp2 = f('highpass', 0), a = f('lowshelf'), b = f('peaking'), c = f('peaking'), d = f('highshelf'), lp = f('lowpass', 0); cad(hp, a, b, c, d, lp); return { ent: hp, sal: lp, filtros: [hp, a, b, c, d, lp], par: { hp: [[hp.frequency]], g1: [[a.gain]], f1: [[a.frequency]], g2: [[b.gain]], f2: [[b.frequency]], q2: [[b.Q]], g3: [[c.gain]], f3: [[c.frequency]], q3: [[c.Q]], g4: [[d.gain]], f4: [[d.frequency]], lp: [[lp.frequency]] } }; },
  filtro(ctx, p) { const a = N_(ctx, 'BiquadFilter', { type: p.tipo }), b = N_(ctx, 'BiquadFilter', { type: p.tipo, Q: 0 }), cs = N_(ctx, 'ConstantSource', { offset: 0 }); cs.start(); cs.connect(a.detune); cs.connect(b.detune); if (p.pend == 24) cad(b, a); return { ent: p.pend == 24 ? b : a, sal: a, fuentes: [cs], par: { f: [[a.frequency], [b.frequency]], q: [[a.Q, v => p.tipo == 'bandpass' || p.tipo == 'notch' ? .5 + v / 2 : v]] }, onda: [[cs.offset, (b, q) => q.lfo ? 1200 * q.lfo * Math.sin(2 * Math.PI * b / q.lfoT) : 0]], fina: q => q.lfo ? q.lfoT / 24 : 0 }; },
  compresor(ctx, p) { const c = comp(ctx, { knee: p.knee }), g = N_(ctx, 'Gain'), e = N_(ctx, 'Gain'), d = N_(ctx, 'Delay', { a: [.05], delayTime: LAT.comp }); cad(e, c, g); e.connect(d); const m = mezclar(ctx, d, g), gan = () => { const q = X.f?.p || p; return aGan(q.gan + .6 * q.umbral * (1 - 1 / q.ratio)); }, X = { ent: e, sal: m.sal, nodo: c, lat: LAT.comp, par: { umbral: [[c.threshold], [g.gain, gan]], ratio: [[c.ratio], [g.gain, gan]], ata: [[c.attack]], rel: [[c.release]], gan: [[g.gain, gan]], mez: m.mez } }; return X; },
  bombeo(ctx, p) { const g = N_(ctx, 'Gain'); return { ent: g, sal: g, par: {}, golpe: 1, onda: [[g.gain, (b, q, M, ul) => { const u = q.fuente == 'pulso' ? ((b % q.cada) + q.cada) % q.cada : b - ul; if (!(u >= 0)) return 1; const s = u * 60 / M.P.bpm; return 1 - q.cuanto * (s < .003 ? s / .003 : 1 - Math.min(1, (s - .003) / q.largo) ** q.forma); }]], fina: () => .03125 }; },
  saturacion(ctx, p) { const e = N_(ctx, 'Gain'), w = N_(ctx, 'WaveShaper', { curve: CURVAS[p.tipo], oversample: '4x' }), g = N_(ctx, 'Gain'), t = N_(ctx, 'BiquadFilter', { type: 'lowpass', Q: 0 }), o = N_(ctx, 'Gain'), r = N_(ctx, 'Gain'), d = N_(ctx, 'Delay', { a: [.05], delayTime: LAT.sat }), dc = N_(ctx, 'BiquadFilter', { type: 'highpass', Q: 0, frequency: 12 }); let u = p.tipo == 'master' ? cad(e, r, w) : cad(e, r, w, dc, t); if (p.tipo == 'ampli') { const a = N_(ctx, 'BiquadFilter', { type: 'highpass', frequency: 95 }), b = N_(ctx, 'BiquadFilter', { type: 'peaking', frequency: 2400, gain: 5, Q: .9 }), c = N_(ctx, 'BiquadFilter', { type: 'lowpass', frequency: 4800, Q: 1 }); u = cad(u, a, b, c); } cad(u, g); e.connect(d); const m = mezclar(ctx, d, g); m.sal.connect(o); return { ent: e, sal: o, lat: LAT.sat, par: { drive: [[r.gain, v => aGan(v) * .5], [g.gain, v => aGan(-v * .62) * 1.6]], tono: [[t.frequency]], sal: [[o.gain, aGan]], mez: m.mez } }; },
  lofi(ctx, p) { const e = N_(ctx, 'Gain'), n = 2 ** (p.bits - 1), w = N_(ctx, 'WaveShaper'), hp = N_(ctx, 'BiquadFilter', { type: 'highpass' }), lp = N_(ctx, 'BiquadFilter', { type: 'lowpass' }), d = N_(ctx, 'Delay', { a: [.1], delayTime: .012 }), l = N_(ctx, 'Oscillator', { frequency: .7 }), g = N_(ctx, 'Gain'); if (p.bits < 16) { const c = new Float32Array(16385); for (let i = 0; i < c.length; i++) c[i] = Math.round((i / 8192 - 1) * n) / n; w.curve = c; } l.connect(g); g.connect(d.delayTime); l.start(); cad(e, hp, w, d, lp); const m = mezclar(ctx, e, lp); return { ent: e, sal: m.sal, fuentes: [l], par: { hp: [[hp.frequency]], lp: [[lp.frequency]], flota: [[g.gain, v => v * .004]], mez: m.mez } }; },
  eco(ctx, p, M) { const e = N_(ctx, 'Gain'), hp = N_(ctx, 'BiquadFilter', { type: 'highpass', Q: 0 }), lp = N_(ctx, 'BiquadFilter', { type: 'lowpass', Q: 0 }), t = Math.min(11.9, p.cada * 60 / M.P.bpm), D = () => N_(ctx, 'Delay', { a: [12], delayTime: t }), a = D(), b = D(), fa = N_(ctx, 'Gain'), fb = N_(ctx, 'Gain'), o = N_(ctx, 'ChannelMerger', { a: [2] }); cad(e, hp, lp); if (p.modo == 'pong') { const mo = N_(ctx, 'Gain', { channelCount: 1, channelCountMode: 'explicit' }); cad(lp, mo, a); cad(a, fa, b); cad(b, fb, a); a.connect(o, 0, 0); b.connect(o, 0, 1); } else { const s = N_(ctx, 'ChannelSplitter', { a: [2] }), st = N_(ctx, 'Gain', { channelCount: 2, channelCountMode: 'explicit' }); cad(lp, st, s); s.connect(a, 0); s.connect(b, 1); cad(a, fa, a); cad(b, fb, b); a.connect(o, 0, 0); b.connect(o, 0, 1); } const m = mezclar(ctx, e, o); return { ent: e, sal: m.sal, bpm: 1, par: { fb: [[fa.gain], [fb.gain]], hp: [[hp.frequency]], lp: [[lp.frequency]], mez: m.mez } }; },
  reverb(ctx, p) { const e = N_(ctx, 'Gain'), hp = N_(ctx, 'BiquadFilter', { type: 'highpass', Q: 0 }), lp = N_(ctx, 'BiquadFilter', { type: 'lowpass', Q: 0 }), c = N_(ctx, 'Convolver', { normalize: false }), g = N_(ctx, 'Gain', { gain: .5 }); c.buffer = impulso(ctx, p.tipo, p.tam, p.pre); cad(e, hp, lp, c, g); const m = mezclar(ctx, e, g); return { ent: e, sal: m.sal, rehace: ['tam', 'pre'], par: { hp: [[hp.frequency]], lp: [[lp.frequency]], mez: m.mez } }; },
  coro(ctx, p) { const e = N_(ctx, 'Gain'), o = N_(ctx, 'ChannelMerger', { a: [2] }), F = p.tipo == 'flanger', L = [], G = [], fb = [], V = []; for (let i = 0; i < 2; i++) { const d = N_(ctx, 'Delay', { a: [.1], delayTime: F ? .003 : .014 + i * .004 }), l = N_(ctx, 'Oscillator'), g = N_(ctx, 'Gain'), k = N_(ctx, 'Gain'), z = N_(ctx, 'ChannelSplitter', { a: [2] }); l.setPeriodicWave(onda(ctx, 'seno', i * 1.7)); cad(l, g).connect(d.delayTime); l.start(); cad(e, d); cad(d, k, d); d.connect(z); z.connect(o, i, i); L.push(l); G.push(g); fb.push(k); } const m = mezclar(ctx, e, o); return { ent: e, sal: m.sal, fuentes: L, par: { vel: L.map(l => [l.frequency]), prof: G.map(g => [g.gain, v => v * (F ? .0045 : .011)]), fb: fb.map(k => [k.gain]), mez: m.mez } }; },
  phaser(ctx, p) { const e = N_(ctx, 'Gain'), A = Array.from({ length: 6 }, () => N_(ctx, 'BiquadFilter', { type: 'allpass', Q: .6 })), l = N_(ctx, 'Oscillator'), g = N_(ctx, 'Gain'), k = N_(ctx, 'Gain'), d = N_(ctx, 'Delay', { a: [.1], delayTime: .003 }); l.connect(g); A.forEach(a => g.connect(a.detune)); l.start(); cad(e, ...A); cad(A[5], k, d, A[0]); const m = mezclar(ctx, e, A[5]); return { ent: e, sal: m.sal, fuentes: [l], par: { vel: [[l.frequency]], base: A.map(a => [a.frequency]), prof: [[g.gain, v => v * 1200]], fb: [[k.gain]], mez: m.mez } }; },
  calidez(ctx, p) { const e = N_(ctx, 'Gain'), a = N_(ctx, 'BiquadFilter', { type: 'peaking', frequency: 230, Q: .55 }), b = N_(ctx, 'BiquadFilter', { type: 'peaking', frequency: 3300, Q: .6 }), r = N_(ctx, 'Gain'), w = N_(ctx, 'WaveShaper', { curve: CURVAS.suave, oversample: '4x' }), g = N_(ctx, 'Gain'), lp = N_(ctx, 'BiquadFilter', { type: 'lowpass', Q: 0 }), d = N_(ctx, 'Delay', { a: [.05], delayTime: .006 }), o = N_(ctx, 'Gain'), L = [[.47, .0011], [1.13, .0004]].map(([f, k]) => { const l = N_(ctx, 'Oscillator', { frequency: f }), z = N_(ctx, 'Gain'); cad(l, z).connect(d.delayTime); l.start(); return [l, z, k]; }); cad(e, a, b, r, w, g, lp, d, o); return { ent: e, sal: o, lat: LAT.sat + .006, fuentes: L.map(x => x[0]), par: { cuanto: [[a.gain, v => 5 * v], [b.gain, v => -6 * v], [r.gain, v => .5 * aGan(9 * v)], [g.gain, v => 1.39 * aGan(-10 * v)]], flota: L.map(([, z, k]) => [z.gain, v => v * k]), brillo: [[lp.frequency]], sal: [[o.gain, aGan]] } }; },
  temblor(ctx, p) { const g = N_(ctx, 'Gain'), s = N_(ctx, 'StereoPanner'), f = (b, q) => { const u = ((b / q.cada) % 1 + 1) % 1; return q.forma == 'seno' ? .5 + .5 * Math.cos(2 * Math.PI * u) : q.forma == 'cuadrada' ? (u < .5 ? 1 : 0) : q.forma == 'baja' ? 1 - u : u; }; cad(g, s); return { ent: g, sal: s, par: {}, onda: [[g.gain, (b, q) => 1 - q.vol * (1 - f(b, q))], [s.pan, (b, q) => q.pan * (q.forma == 'seno' ? Math.sin(2 * Math.PI * b / q.cada) : 2 * f(b, q) - 1)]], fina: q => q.cada / 32 }; },
  puerta(ctx, p) { const e = N_(ctx, 'Gain'), g = N_(ctx, 'Gain'); e.connect(g); const m = mezclar(ctx, e, g); return { ent: e, sal: m.sal, par: { mez: m.mez }, onda: [[g.gain, (b, q) => { const s = q.pasos || 'x', i = Math.floor(b / q.cada + 1e-6), u = b / q.cada - i, c = s[((i % s.length) + s.length) % s.length]; return c == '-' || u > q.largo ? q.piso : c == 'o' ? .55 : 1; }]], fina: q => q.cada / 20 }; },
  ancho(ctx, p) { const e = N_(ctx, 'Gain', { channelCount: 2, channelCountMode: 'explicit' }), s = N_(ctx, 'ChannelSplitter', { a: [2] }), G = v => N_(ctx, 'Gain', { gain: v }), a = G(.5), b = G(.5), c = G(.5), d = G(-.5), hp = N_(ctx, 'BiquadFilter', { type: 'highpass', Q: 0 }), w = G(1), inv = G(-1), o = N_(ctx, 'ChannelMerger', { a: [2] }), g = G(1); e.connect(s); s.connect(a, 0); s.connect(b, 1); s.connect(c, 0); s.connect(d, 1); c.connect(hp); d.connect(hp); cad(hp, w, inv); for (const n of [a, b]) { n.connect(o, 0, 0); n.connect(o, 0, 1); } w.connect(o, 0, 0); inv.connect(o, 0, 1); o.connect(g); return { ent: e, sal: g, par: { w: [[w.gain]], mono: [[hp.frequency]], gan: [[g.gain, aGan]] } }; },
  /** Espacio 3D. Apertura: copias muy cortas que se suman de un lado y se restan del otro (en mono se cancelan solas). Lado: el oído lejano oye más tarde, más bajo y más oscuro. Distancia: menos directo, menos agudos y más sala. */
  espacio(ctx, p) {
    const G = v => N_(ctx, 'Gain', { gain: v }), F = (type, f) => N_(ctx, 'BiquadFilter', { type, Q: 0, frequency: f }), e = N_(ctx, 'Gain', { channelCount: 2, channelCountMode: 'explicit' }), s = N_(ctx, 'ChannelSplitter', { a: [2] }), mid = G(1), lat = G(1), hp = F('highpass', 160), w = G(1), aire = G(0), inv = G(-1), o = N_(ctx, 'ChannelMerger', { a: [2] }), niv = G(1); e.connect(s);
    for (const [i, v] of [[0, .5], [1, .5]]) { const g = G(v); s.connect(g, i); g.connect(mid); } for (const [i, v] of [[0, .5], [1, -.5]]) { const g = G(v); s.connect(g, i); g.connect(lat); }
    for (const [t, v] of [[.0071, .62], [.0113, -.55], [.0179, .48], [.0263, -.4]]) { const d = N_(ctx, 'Delay', { a: [.05], delayTime: t }), g = G(v); cad(mid, d, g, aire); } cad(lat, w, hp); aire.connect(hp); hp.connect(inv); mid.connect(o, 0, 0); mid.connect(o, 0, 1); hp.connect(o, 0, 0); inv.connect(o, 0, 1); o.connect(niv);
    const X = N_(ctx, 'ConstantSource', { offset: 0 }), L = N_(ctx, 'ConstantSource', { offset: 0 }), Z = N_(ctx, 'ConstantSource', { offset: 0 }), bus = G(1); X.connect(bus); L.connect(bus); for (const c of [X, L, Z]) c.start();
    const s2 = N_(ctx, 'ChannelSplitter', { a: [2] }), o2 = N_(ctx, 'ChannelMerger', { a: [2] }), dir = G(1), a1 = G(0), a2 = G(0), sal = G(1), lp = []; niv.connect(s2);
    for (const i of [0, 1]) { const d = N_(ctx, 'Delay', { a: [.01], delayTime: 0 }), g = G(0), f = F("lowpass", 21500), S = k => { const n = N_(ctx, 'WaveShaper', { curve: CURVAS[k + i] }); bus.connect(n); return n; }; f.detune.automationRate = f.frequency.automationRate = 'k-rate'; S('itd').connect(d.delayTime); S('ild').connect(g.gain); S('som').connect(f.detune); cad(Z, G(-1300)).connect(f.detune); s2.connect(d, i); cad(d, g, f).connect(o2, 0, i); lp.push(f); }
    const rh = F('highpass', 240), c = N_(ctx, 'Convolver', { normalize: false }); c.buffer = impulso(ctx, 'hall', 1.7, .014); cad(o2, dir, sal); cad(o2, a1, rh); cad(o2, a2, rh); cad(rh, c, sal);
    return { ent: e, sal, fuentes: [X, L, Z], par: { x: [[X.offset]], dist: [[dir.gain, v => 1 - .68 * v], [a2.gain, v => .3 * v], ...lp.map(f => [f.frequency, v => 21500 * .19 ** v])], ape: [[aire.gain], [w.gain, v => 1 + .8 * v], [a1.gain, v => .06 * v], [niv.gain, v => 1 / Math.sqrt(1 + .45 * v * v)]], bajos: [[hp.frequency]] }, onda: [[L.offset, (b, q) => q.gira * Math.sin(2 * Math.PI * b / q.cada)], [Z.offset, (b, q) => q.gira * (.5 - .5 * Math.cos(2 * Math.PI * b / q.cada))]], fina: q => q.cada / 32 };
  },
  limitador(ctx, p) { const e = N_(ctx, 'Gain'), c = comp(ctx, { knee: 0 }), g = N_(ctx, 'Gain'); c.ratio.value = 20; c.attack.value = .0008; cad(e, c, g); return { ent: e, sal: g, nodo: c, lat: LAT.comp, par: { gan: [[e.gain, aGan]], techo: [[c.threshold], [g.gain, v => aGan(.6 * v * .95)]], rel: [[c.release]] } }; }
};
const LAT = { comp: .006, sat: 0 };
/** Mide cuánto atrasan el compresor y la saturación de este navegador, para que todas las pistas salgan juntas. */
async function medirLatencias(sr) {
  const uno = async f => { const c = new OfflineAudioContext(1, 4096, sr), b = c.createBuffer(1, 4096, sr); b.getChannelData(0)[0] = .01; const s = c.createBufferSource(); s.buffer = b; cad(s, f(c), c.destination); s.start(); const y = (await c.startRendering()).getChannelData(0); let m = 0, j = 0; y.forEach((v, i) => { if (Math.abs(v) > m) { m = Math.abs(v); j = i; } }); return j / sr; };
  try { LAT.comp = await uno(c => c.createDynamicsCompressor()); LAT.sat = await uno(c => N_(c, 'WaveShaper', { curve: CURVAS.suave, oversample: '4x' })); } catch { }
}

/* ---------- curvas de automatización: [[pulso, valor de 0 a 1], …] ---------- */
/* Modulación: una perilla que va y viene todo el tiempo, a tempo, alrededor de donde está (o de su curva). m = { f: dibujo, cada: pulsos, cant: 0 a 1 }. */
const azarDe = n => { let x = Math.imul(n ^ 0x9e3779b9, 2654435761); x ^= x >>> 15; x = Math.imul(x, 2246822519); x ^= x >>> 13; return (x >>> 0) / 4294967295; };
const ONDA_MOD = { ola: u => Math.sin(2 * Math.PI * u), punta: u => u < .25 ? 4 * u : u < .75 ? 2 - 4 * u : 4 * u - 4, cae: u => 1 - 2 * u, sube: u => 2 * u - 1, corte: u => u < .5 ? 1 : -1, azar: (u, n) => 2 * azarDe(n) - 1 };
const ondaMod = (m, b) => { const x = b / m.cada + 1e-9, n = Math.floor(x); return (ONDA_MOD[m.f] || ONDA_MOD.ola)(x - n, n); };
/** Las curvas de una pista con su modulación encima. Sin modulación, son las curvas tal cual. */
function autoDe(p) {
  const A = p.auto || {}, E = p.mod && Object.entries(p.mod); if (!E?.length) return A; const R = { ...A }; for (const [k, m] of E) { const [i, q] = k.split('.'), f = q && i != 'inst' && (p.fx || []).find(f => f.id == i), s = !q ? CTL_PISTA[k] : i == 'inst' ? INSTR[p.inst?.tipo]?.p[q] : EFECTOS[f?.tipo]?.p[q]; if (!s || !(m.cant > 0)) continue;
    const C = A[k]?.length ? A[k].slice() : [[0, norm(s, (!q ? p[k] : i == 'inst' ? p.inst.p[q] : f.p[q]) ?? s[3])]]; C.mod = m; R[k] = C; } return R;
}
/** Momentos donde hay que escribir el valor de una modulación: seguidos en las suaves, pegados al salto en las que saltan. */
function puntosMod(m, a, b, X) { const salta = !['ola', 'punta'].includes(m.f); if (m.f != 'azar' && m.f != 'corte') { const p = Math.max(1 / 64, m.cada / 16); for (let x = Math.ceil(a / p + 1e-6) * p; x < b - 1e-6; x += p) X.push(x); } if (salta) { const c = m.f == 'corte' ? m.cada / 2 : m.cada; for (let x = Math.ceil(a / c - 1e-6) * c; x < b; x += c) for (const y of [x - .012, x]) if (y > a && y < b) X.push(y); } }
function valorEn(C, b) { return C.mod ? Math.max(0, Math.min(1, valorDe(C, b) + C.mod.cant * ondaMod(C.mod, b))) : valorDe(C, b); }
function valorDe(C, b) { if (b <= C[0][0]) return C[0][1]; let i = C.length - 1; if (b >= C[i][0]) return C[i][1]; while (C[i][0] > b) i--; const [x, y] = C[i], [z, w] = C[i + 1]; return z == x ? w : y + (w - y) * (b - x) / (z - x); }

/* ---------- qué suena en un tramo ---------- */
/** Notas que empiezan entre a y b (pulsos). Con `desde`, también las que ya venían sonando. */
function notasDe(c, ini, a, b, f, colgadas) {
  const L = c.largo, fin = ini + (c.dur ?? 1e9), A = Math.max(a, ini), Z = Math.min(b, fin); if (c.mudo || Z <= A && !(colgadas && a < fin && a > ini)) return;
  const max = colgadas ? Math.max(0, ...c.notas.map(n => n[1])) : 0;
  for (let k = Math.floor((A - max - ini + c.off) / L); k * L - c.off + ini < Z; k++) for (const n of c.notas) {
    if (n[0] >= L) continue; const t = n[0] + k * L - c.off + ini, d = Math.min(n[1], fin - t);
    if (t >= A - 1e-7 && t < Z - 1e-7) f(t, d, n[2], n[3], n); else if (colgadas && t < A && t >= ini - 1e-7 && t + d > A + .05) f(A, t + d - A, n[2], n[3], n);
  }
}
/** Tramos de audio que empiezan entre a y b: (empieza, dura, posición dentro del audio), en pulsos. */
function audiosDe(c, ini, a, b, f, colgados) {
  if (c.mudo) return; const L = c.largo, fin = ini + (c.dur ?? 1e9);
  if (!L) { const t = Math.max(ini, colgados ? a : ini); if (t < fin && t < b && (t >= a - 1e-7)) f(t, fin - t, c.off + t - ini); return; }
  const o = c.lini || 0; for (let k = Math.floor((Math.max(a, ini) - ini + c.off - o) / L); ; k++) { const s = ini - c.off + o + k * L, t = Math.max(s, ini, colgados ? a : -1e9), e = Math.min(s + L, fin); if (s >= b || s >= fin) break; if (t < e - 1e-7 && t < b - 1e-7 && t >= a - 1e-7) f(t, e - t, o + t - s); }
}

/* ---------- haces: los osciladores de una nota, ya sumados ----------
   Un sinte de 5 voces usa 10 osciladores por nota, y todo el audio en vivo corre en un solo núcleo. Al reproducir, esa suma se calcula una vez por altura
   y después suena como una grabación; el filtro, el volumen y los efectos siguen en vivo. Al exportar no se usa: ahí van los osciladores. */
const Haces = {
  L: new Map(), cola: [], van: 0, peso: 0, TOPE: 160e6, FIN: 6, CRUCE: .5,
  sirve: p => +p.voces > 1 && (p.v1 > 0 || p.v2 > 0) && !(p.fm > 0) && !(+p.mono && p.glide),
  clave: (p, m, sr) => [sr, m, p.o1, p.oct1, p.v1, p.o2, p.oct2, p.s2, p.v2, p.voces, p.desaf, p.ancho].join(),
  /** El haz listo para esa nota, o nada: mientras se prepara suenan los osciladores de siempre. */
  dar(p, m, dur, sr) { const k = this.clave(p, m, sr), h = this.L.get(k); if (h?.buf && (h.vuelta || h.buf.duration >= dur + p.aR * 1.6 + .1)) { this.L.delete(k); this.L.set(k, h); return h; } this.pedir(p, m, dur, sr); },
  pedir(p, m, dur, sr) { const k = this.clave(p, m, sr), s = Math.min(this.FIN + this.CRUCE, Math.ceil((dur + p.aR * 1.6 + .15) * 2) / 2), h = this.L.get(k); if (h && h.s >= s) return; this.L.set(k, { ...h, s }); this.cola.push([k, { ...p }, m, s, sr]); clearTimeout(this.r); this.r = setTimeout(() => this.seguir(), 250); },
  seguir() { while (this.van < 2 && this.cola.length) { const [k, p, m, s, sr] = this.cola.shift(), h = this.L.get(k); if (!h || h.s != s) continue; this.van++; this.hacer(p, m, s, sr).then(b => { this.peso += b.length * 8 - (h.buf ? h.buf.length * 8 : 0); this.L.set(k, { s, buf: b, vuelta: s >= this.FIN + this.CRUCE }); for (const [q, x] of this.L) { if (this.peso < this.TOPE) break; if (x.buf && q != k) { this.peso -= x.buf.length * 8; this.L.delete(q); } } }, () => this.L.delete(k)).finally(() => { this.van--; this.seguir(); }); } },
  async hacer(p, m, s, sr) {
    const c = new OfflineAudioContext(2, Math.ceil(s * sr), sr), f = 440 * 2 ** ((m - 69) / 12); if (p.v1 > 0) unisono(c, p, m, p.o1, f * 2 ** p.oct1, p.v1, c.destination, 0); if (p.v2 > 0) unisono(c, p, m, p.o2, f * 2 ** (+p.oct2 + p.s2 / 12), p.v2, c.destination, 0); const b = await c.startRendering();
    if (s >= this.FIN + this.CRUCE) { const n = Math.round(this.CRUCE * sr), e = Math.round(this.FIN * sr); for (let q = 0; q < 2; q++) { const d = b.getChannelData(q); for (let i = 0; i < n && e + i < d.length; i++) { const u = i / n * Math.PI / 2; d[e + i] = d[e + i] * Math.cos(u) + d[i] * Math.sin(u); } } } return b;
  },
  /** Prepara todas las notas del tema apenas se abre. */
  tema(P, sr) { for (const p of P.pistas) if (p.inst?.tipo == 'sinte' && this.sirve(p.inst.p)) { const D = new Map(); for (const c of [...p.clips, ...Object.values(p.celdas || {})]) for (const [, d, m] of c.notas || []) D.set(m, Math.max(D.get(m) || 0, d)); for (const [m, d] of D) this.pedir(p.inst.p, m, d * 60 / P.bpm, sr); } },
  get faltan() { return this.cola.length + this.van; }
};
/** Voces desafinadas y abiertas en estéreo: el sonido "gordo". Devuelve los osciladores. */
function unisono(c, p, m, tipo, fr, gan, sum, t, cada) {
  const n = +p.voces, me = N_(c, 'ChannelMerger', { a: [2] }), L = N_(c, 'Gain'), R = N_(c, 'Gain'), O = []; L.connect(me, 0, 0); R.connect(me, 0, 1); me.connect(sum);
  for (let k = 0; k < n; k++) { const o = c.createOscillator(), x = 2 * k / (n - 1) - 1, v = gan / Math.sqrt(n), a = p.ancho * x * (k % 2 ? 1 : -1) * (n == 2 ? -1 : 1), l = N_(c, 'Gain', { gain: v * Math.sqrt((1 - a) / 2) * 1.41 }), r = N_(c, 'Gain', { gain: v * Math.sqrt((1 + a) / 2) * 1.41 }); o.setPeriodicWave(onda(c, tipo, (k * 5 + m) % 8)); o.frequency.value = fr; o.detune.value = x * p.desaf; cada?.(o); o.connect(l); l.connect(L); o.connect(r); r.connect(R); o.start(t); O.push(o); }
  return O;
}

class Motor {
  constructor(ctx, P, banco, op = {}) {
    Object.assign(this, { ctx, P, banco, op, pis: new Map(), sonando: false, ses: {}, voces: new Set(), corr: 0 });
    this.maestro = this.canal(P.maestro, true); const fin = this.fin = N_(ctx, 'Gain'); this.maestro.sal.connect(fin);
    if (!op.offline) { const s = comp(ctx, { knee: 0 }), g = N_(ctx, 'Gain', { gain: aGan(-.6 * .95 * .5) }); s.threshold.value = -.5; s.ratio.value = 20; s.attack.value = .0008; s.release.value = .08; cad(fin, s, g, ctx.destination); this.seguro = s; const z = N_(ctx, 'ChannelSplitter', { a: [2] }); fin.connect(z); this.med = [0, 1].map(i => { const a = N_(ctx, 'Analyser', { fftSize: 2048 }); z.connect(a, i); return a; }); this.espectro = N_(ctx, 'Analyser', { fftSize: 4096, smoothingTimeConstant: .8 }); fin.connect(this.espectro); this.clic = N_(ctx, 'Gain', { gain: .5 }); this.clic.connect(ctx.destination); } else fin.connect(op.destino || ctx.destination);
    for (const p of P.pistas) this.pis.set(p.id, this.canal(p)); this.rutas();
  }
  /** Un canal: entrada → efectos → volumen → paneo → mudo → atraso → salida. */
  canal(p, maestro) {
    const c = this.ctx, ch = { p, ent: N_(c, 'Gain'), paso: N_(c, 'Gain'), prev: N_(c, 'Gain'), vol: N_(c, 'Gain'), pan: N_(c, 'StereoPanner'), mudo: N_(c, 'Gain'), env: { A: N_(c, 'Gain'), B: N_(c, 'Gain') }, sal: N_(c, 'Gain'), atr: N_(c, 'Delay', { a: [.2], delayTime: 0 }), fx: new Map(), aud: new Set(), aut: {} };
    ch.paso.connect(ch.prev); cad(ch.prev, ch.vol, ch.pan, ch.mudo, ch.atr, ch.sal); if (!this.op.offline && !maestro) { ch.med = N_(c, 'Analyser', { fftSize: 1024 }); ch.med.pista = p.id; ch.mudo.connect(ch.med); } ch.mudo.connect(ch.env.A); ch.mudo.connect(ch.env.B);
    ch.par = { vol: [[ch.vol.gain, fader]], pan: [[ch.pan.pan]], envA: [[ch.env.A.gain, fader]], envB: [[ch.env.B.gain, fader]] };
    this.instrumento(ch); this.cadena(ch); for (const k in ch.par) this.fijar(ch.par[k], p[k] ?? CTL_PISTA[k][3]); return ch;
  }
  cadena(ch) {
    for (const d of ch.fx.values()) { d.fuentes?.forEach(s => { try { s.stop(); } catch { } }); d.sal.disconnect(); } ch.ent.disconnect(); ch.fx.clear(); let u = ch.ent; ch.lat = 0;
    for (const f of ch.p.fx || []) { if (!f.on || !CREA[f.tipo]) continue; const d = CREA[f.tipo](this.ctx, f.p, this); d.f = f; ch.fx.set(f.id, d); u.connect(d.ent); u = d.sal; ch.lat += d.lat || 0; for (const k in d.par) this.fijar(d.par[k], f.p[k]); }
    u.connect(ch.paso); ch.firma = this.firma(ch.p);
  }
  firma(p) { return JSON.stringify((p.fx || []).map(f => [f.id, f.tipo, f.on, ...Object.entries(EFECTOS[f.tipo].p).filter(([k, s]) => (!automatizable(s) && !['fuente', 'cada', 'lfoT', 'pasos', 'forma'].includes(k)) || k == 'tam' || k == 'pre' || (f.tipo == 'eco' && k == 'cada')).map(([k]) => f.p[k]), f.tipo == 'eco' ? this.P.bpm : 0])); }
  fijar(L, v, t) { for (const [par, f] of L) { const x = f ? f(v) : v; t == null ? par.value = x : par.setTargetAtTime(x, t, .012); } }
  /** Conexiones entre canales, mudo y solo, y compensación de atrasos. */
  rutas() {
    const P = this.P, S = P.pistas.some(p => p.solo), ruta = p => { let r = p, s = p.solo; while (r.grupo) { r = P.pistas.find(q => q.id == r.grupo) || {}; s ||= r.solo; } return s; }, hijoSolo = p => P.pistas.some(q => q.grupo == p.id && (q.solo || hijoSolo(q)));
    const lat = p => (this.pis.get(p.id)?.lat || 0) + (p.grupo ? lat(P.pistas.find(q => q.id == p.grupo) || {}) : 0); let m = 0; for (const p of P.pistas) if (p.tipo != 'grupo') m = Math.max(m, lat(p)); this.atraso = m;
    for (const p of P.pistas) {
      const ch = this.pis.get(p.id); if (!ch) continue; ch.p = p; ch.sal.disconnect(); ch.env.A.disconnect(); ch.env.B.disconnect();
      this.enchufar(ch);
      const calla = p.mudo || (S && p.tipo != 'envio' && !ruta(p) && !hijoSolo(p)); this.op.offline ? ch.mudo.gain.value = calla ? 0 : 1 : ch.mudo.gain.setTargetAtTime(calla ? 0 : 1, this.ctx.currentTime, .008);
      ch.atr.delayTime.value = p.tipo == 'grupo' || p.tipo == 'envio' ? 0 : Math.min(.19, m - lat(p));
    }
  }
  enchufar(ch) { const p = ch.p, g = p.grupo && this.pis.get(p.grupo); if (!this.op.sueltas) ch.sal.connect(g ? g.ent : this.maestro.ent); else if (g) ch.sal.connect(g.ent); else ch.sal.connect(this.op.sueltas(p)); for (const e of ['A', 'B']) { const r = this.pis.get('env' + e); if (r && p.tipo != 'envio') ch.env[e].connect(r.ent); } if (ch.med) ch.mudo.connect(ch.med); ch.duerme = 0; ch.hasta = 0; }
  /** En vivo, un canal que no suena se desenchufa: así sus efectos no gastan procesador. Vuelve solo con la próxima nota, antes de que suene. */
  dormir() { const t = this.ctx.currentTime; if (t < (this.ronda || 0)) return; this.ronda = t + .5; if (this.op.fluido && this.sonando) Fluido.ventana(); const V = new Set(); for (const v of this.voces) V.add(v.ch); for (const ch of this.pis.values()) { this.soltar?.(ch, t); if (ch.duerme || !ch.med || ch.p.tipo == 'grupo' || ch.p.tipo == 'envio') continue; if (V.has(ch) || !ch.hasta) ch.hasta = t + (ch.p.fx.some(f => f.on && (['eco', 'reverb', 'espacio'].includes(f.tipo))) ? 16 : 1.5); else if (t > ch.hasta) { ch.sal.disconnect(); ch.env.A.disconnect(); ch.env.B.disconnect(); ch.mudo.disconnect(ch.med); ch.duerme = 1; } } }
  desvelar(ch) { if (ch.duerme) { this.enchufar(ch); ch.recien = 1; } }
  /* ---------- instrumentos ---------- */
  instrumento(ch) {
    const i = ch.p.inst; ch.inst?.nodos.forEach(n => { try { n.stop?.(); } catch { } n.disconnect(); }); ch.inst = null; ch.fi = JSON.stringify([i?.tipo, this.P.bpm, i?.zona]); if (!i) return; const c = this.ctx, sal = N_(c, 'Gain'); sal.connect(ch.ent); const I = ch.inst = { tipo: i.tipo, sal, nodos: [sal], par: { gan: [[sal.gain, aGan]] }, ahogo: {} };
    if (i.tipo != 'bateria') { const cs = N_(c, 'ConstantSource', { offset: 0 }); cs.start(); I.corte = cs; I.nodos.push(cs); I.par.corte = [[cs.offset, v => 1200 * Math.log2(v / 440)]]; if (this.banco.grabado?.(i)?.fuerza) { const a = I.fu = N_(c, 'ConstantSource', { offset: 0 }), b = I.fz = N_(c, 'ConstantSource', { offset: 0 }); a.start(); b.start(); I.nodos.push(a, b); I.par.fuerza = [[a.offset, v => Math.cos(v * Math.PI / 2)], [b.offset, v => Math.sin(v * Math.PI / 2)]]; } }
    if (i.tipo == 'sinte') { const l = I.lfo = N_(c, 'Oscillator'), a = N_(c, 'Gain'), b = I.lfoP = N_(c, 'Gain'); l.start(); l.connect(a); l.connect(b); a.connect(I.corte.offset); I.nodos.push(l, a, b); I.par.lfoF = [[a.gain, v => v * 1200]]; I.par.lfoP = [[b.gain]]; I.par.lfoT = [[l.frequency, v => this.P.bpm / 60 / v]]; }
    for (const k in I.par) this.fijar(I.par[k], i.p[k]);
  }
  voz(ch, t, dur, m, vel, vivo) {
    const i = ch.p.inst, I = ch.inst; if (!i || !I) return; this.desvelar(ch); const f = I.tipo == 'sinte' ? 'vSinte' : I.tipo == 'bateria' ? 'vPad' : 'vMuestra', v = this[f](ch, i, I, t, dur, m, vel / 127, vivo); if (!v) return; v.ch = ch; v.t = t; this.voces.add(v); v.guia.onended = () => { this.voces.delete(v); v.ult.disconnect(); }; return v;
  }
  /** Volumen de una nota: sube, cae hasta el sostén, y al soltar se apaga. Devuelve cómo cortarla antes. */
  envolvente(g, p, t, dur, nivel, D = p.aD, S = p.aS) {
    const A = Math.max(p.aA, .0008), k = D / 3.5, en = x => x < A ? nivel * x / A : nivel * (S + (1 - S) * Math.exp(-(x - A) / k)); g.setValueAtTime(0, t);
    const sube = Math.min(A, dur); g.linearRampToValueAtTime(en(sube), t + sube); if (dur > A) g.setTargetAtTime(nivel * S, t + A, k);
    const soltar = (T, R = p.aR) => { const x = Math.max(0, T - t); g.cancelScheduledValues(T); if (x < A) g.linearRampToValueAtTime(en(x), T); else g.setValueAtTime(en(x), T); g.setTargetAtTime(0, T, R / 5); return T + R * 1.6 + .02; }; return soltar;
  }
  vSinte(ch, i, I, t, dur, m, vel) {
    const c = this.ctx, p = i.p, f = 440 * 2 ** ((m - 69) / 12), sum = N_(c, 'Gain', { gain: .5 }), fl = N_(c, 'BiquadFilter', { type: p.tipoF, frequency: 440 }), f2 = p.pend == 24 && N_(c, 'BiquadFilter', { type: p.tipoF, frequency: 440, Q: 0 }), g = N_(c, 'Gain', { gain: 0 }), O = [], q = p.tipoF == 'bandpass' ? .6 + p.res / 3 : p.res; fl.Q.value = q; const kr = !this.op.offline || this.op.haces; if (kr) for (const x of [fl, f2]) if (x) x.frequency.automationRate = x.detune.automationRate = x.Q.automationRate = 'k-rate'; /* en vivo el filtro se recalcula cada 3 ms y no en cada muestra */
    if (f2) cad(sum, f2, fl, g); else cad(sum, fl, g); g.connect(I.sal); for (const x of [fl, f2]) if (x) { I.corte.connect(x.detune); if (p.envF) { const d = x.detune, e = p.envF * 1200 * (.45 + .55 * vel); const fA = kr ? Math.max(p.fA, .0061) : p.fA; if (kr && p.fA < .0061) { /* el navegador se saltea una rampa más corta que su cuadro de 3 ms y la envolvente arrancaría a medio abrir */ d.setValueAtTime(e, t); d.setValueAtTime(e, t + .003); } else { d.setValueAtTime(0, t); d.linearRampToValueAtTime(e, t + fA); } d.setTargetAtTime(e * p.fS, t + (kr && p.fA < .0061 ? .003 : fA), p.fD / 3.5); } }
    let mod; if (p.fm > 0) { mod = N_(c, 'Oscillator', { frequency: f * p.fmR }); const mg = N_(c, 'Gain'); mg.gain.setValueAtTime(p.fm * f * vel, t); mg.gain.setTargetAtTime(p.fm * f * .04, t, p.fmD / 3); mod.connect(mg); mod.start(t); O.push(mod); mod = mg; }
    const cada = o => { if (p.lfoP) I.lfoP.connect(o.detune); mod?.connect(o.frequency); if (I.ult != null && p.glide && +p.mono) { const fr = o.frequency.value; o.frequency.setValueAtTime(fr * 2 ** ((I.ult - m) / 12), t); o.frequency.exponentialRampToValueAtTime(fr, t + p.glide); } };
    const osc = (tipo, fr, gan, uni) => { if (uni && +p.voces > 1) { O.push(...unisono(c, p, m, tipo, fr, gan, sum, t, cada)); return; } const o = c.createOscillator(), z = N_(c, 'Gain', { gain: gan }); o.setPeriodicWave(onda(c, tipo, 0)); o.frequency.value = fr; cada(o); o.connect(z); z.connect(sum); o.start(t); O.push(o); };
    const haz = (!this.op.offline || this.op.haces) && Haces.sirve(p) && Haces.dar(p, m, dur, c.sampleRate);
    if (haz) { const s = N_(c, 'BufferSource', { buffer: haz.buf }); if (haz.vuelta) { s.loop = true; s.loopStart = Haces.CRUCE; s.loopEnd = Haces.FIN + Haces.CRUCE; } if (p.lfoP) I.lfoP.connect(s.detune); s.connect(sum); s.start(Math.round(t * c.sampleRate) / c.sampleRate); O.push(s); }
    else { if (p.v1 > 0) osc(p.o1, f * 2 ** p.oct1, p.v1, 1); if (p.v2 > 0) osc(p.o2, f * 2 ** (+p.oct2 + p.s2 / 12), p.v2, 1); } if (p.sub > 0) osc('seno', f / (m > 47 ? 2 : 1), p.sub); if (p.ruido > 0) { const s = N_(c, 'BufferSource', { buffer: this.banco.ruido(c), loop: true }), z = N_(c, 'Gain', { gain: p.ruido * .5 }); cad(s, z, sum); s.start(t, (m * .37 + t) % 1); O.push(s); }
    if (!O.length) return; if (+p.mono) { const w = I.mono; if (w && w.fin > t && w.t <= t) w.parar(t, .012); }
    const sol = this.envolvente(g.gain, p, t, dur, .25 + .75 * vel), v = { ult: g, guia: O.at(-1), fin: t + dur, parar: (T, R) => { T = Math.max(T, t); v.fin = T; const e = sol(T, R); for (const o of O) try { o.stop(e); } catch { } } }; if (dur < 1e6) v.parar(t + dur); v.fin = t + dur; I.ult = m; I.mono = { t, get fin() { return v.fin; }, parar: v.parar }; return v;
  }
  vMuestra(ch, i, I, t, dur, m, vel) {
    const c = this.ctx, p = i.p, Z = this.banco.zonas(i); if (!Z?.length) return; const mz = m + +p.afin, z = Z.reduce((a, b) => Math.abs(b[0] - mz) < Math.abs(a[0] - mz) ? b : a), buf = this.banco.buffer(z[1]); if (!buf) return;
    const s = N_(c, 'BufferSource', { buffer: buf }), fl = N_(c, 'BiquadFilter', { type: 'lowpass', frequency: 440, Q: p.res }), g = N_(c, 'Gain', { gain: 0 }), r = 2 ** ((m + +p.afin - z[0]) / 12); s.playbackRate.value = r; I.corte.connect(fl.detune); if (p.envF) { fl.detune.setValueAtTime(p.envF * 1200 * vel, t); fl.detune.setTargetAtTime(0, t, p.fD / 3.5); }
    const G = !i.audio && this.banco.grabado?.(i), O = [s], bu = !+p.largo && (G?.bucles?.[Z.indexOf(z)] || G?.bucle); if (I.fu && z[2]) { const b2 = this.banco.buffer(z[2]), g1 = N_(c, 'Gain', { gain: 0 }), g2 = N_(c, 'Gain', { gain: 0 }); I.fu.connect(g1.gain); I.fz.connect(g2.gain); cad(s, g1, fl); if (b2) { const s2 = N_(c, 'BufferSource', { buffer: b2 }); s2.playbackRate.value = r; cad(s2, g2, fl); O.push(s2); } cad(fl, g, I.sal); } else cad(s, fl, g, I.sal); for (const x of O) { if (bu) { x.loop = true; x.loopStart = bu[0]; x.loopEnd = bu[1]; } x.start(t); } const todo = bu ? 1e9 : buf.duration / r, d = +p.largo ? todo : Math.min(dur, todo), sol = this.envolvente(g.gain, { aA: p.aA, aR: p.aR }, t, d, .2 + .8 * vel, 1, 1), v = { ult: g, guia: s, fin: t + d, parar: (T, R) => { T = Math.max(T, t); const e = sol(T, R); for (const x of O) try { x.stop(e); } catch { } } }; if (d < 1e6) v.parar(t + d); return v;
  }
  vPad(ch, i, I, t, dur, m, vel) {
    const c = this.ctx, k = m - 36, d = i.pads[k], buf = d?.s && !d.mudo && this.banco.buffer(d.s); if (!buf) return; const s = N_(c, 'BufferSource', { buffer: buf }), g = N_(c, 'Gain', { gain: 0 }), pa = N_(c, 'StereoPanner', { pan: d.pan || 0 }), r = 2 ** (((d.tono || 0) + +i.p.afin) / 12); s.playbackRate.value = r; cad(s, g, pa, I.sal); const de = Math.min(d.dec ?? 4, i.p.dec), n = aGan(d.g || 0) * (.12 + .88 * vel ** 1.4), D = buf.duration / r; g.gain.setValueAtTime(n, t); if (de < 3.9) { g.gain.setValueAtTime(n, t + de * .4); g.gain.setTargetAtTime(0, t + de * .4, de * .18); } if (d.len) { const L = d.len / r; s.start(t, d.ini); g.gain.setValueAtTime(n, t + Math.max(.001, L - .004)); g.gain.linearRampToValueAtTime(0, t + L); s.stop(t + L + .01); } else s.start(t); if (de * 1.6 < D && de < 3.9 && !d.len) s.stop(t + de * 1.6);
    const v = { ult: pa, guia: s, fin: t + D, suelto: 1, parar: T => { T = Math.max(T, t); g.gain.cancelScheduledValues(T); g.gain.setTargetAtTime(0, T, .006); try { s.stop(T + .05); } catch { } } }; if (k == 4 || k == 5) { const w = I.ahogo.h; if (w && w.fin > t) w.parar(t); I.ahogo.h = v; } return v;
  }
  /* ---------- audio ---------- */
  /** Si el clip que viene es la continuación de este (un corte hecho con la tijera), los dos se cruzan 3 ms: sin eso la unión hace un tic. */
  sigue(ch, c, ini, pos, dur) { if (ch.sesion || c.largo || c.fo || Math.abs(pos + dur - (c.off || 0) - c.dur) > 1e-4) return false; const f = ini + c.dur; return ch.p.clips.some(q => q.audio == c.audio && !q.largo && !q.fi && !q.rev && Math.abs(q.ini - f) < 1e-4 && Math.abs((q.off || 0) - (c.off || 0) - c.dur) < 1e-3); }
  sonarAudio(ch, c, t, durB, posB, iniB) {
    const L = this.banco.listo(c, this.P); if (!L) { this.falta?.(c); return; } this.desvelar(ch); const spb = 60 / this.P.bpm, off = posB * spb - L.t0, s = N_(this.ctx, 'BufferSource', { buffer: L.buf }), g = N_(this.ctx, 'Gain'), r = L.r || 1; s.playbackRate.value = r; let dur = durB * spb, de = 0; if (off < 0) { de = -off / 1; dur -= de; } let pos = Math.max(0, off) * r; if (dur <= .001 || pos >= L.buf.duration) return; if (this.sigue(ch, c, iniB, posB, durB)) dur += .003; dur = Math.min(dur, (L.buf.duration - pos) / r);
    let T = t + de; if (r == 1 && L.buf.sampleRate == this.ctx.sampleRate) { const f = L.buf.sampleRate, o = Math.round((T - pos) * f), k = Math.round(T * f); T = k / f; pos = Math.max(0, k - o) / f; } /* en muestras enteras: si no, el navegador interpola y opaca los agudos */ const n = aGan(c.gan || 0), X = ch.sesion ? 1e9 : c.dur, e = b => { const u = b - iniB; let v = 1; if (c.fi > 0) v *= Math.sin(Math.PI / 2 * Math.max(0, Math.min(1, u / c.fi))); if (c.fo > 0) v *= Math.sin(Math.PI / 2 * Math.max(0, Math.min(1, (X - u) / c.fo))); return v; }, b0 = this.pulsoDe(T), m = .003, G = g.gain;
    G.setValueAtTime(pos < .002 ? n * e(b0) : 0, T); G.linearRampToValueAtTime(n * e(b0 + m / spb), T + m); const K = (a, z) => { const k = 12; for (let j = 1; j <= k; j++) { const b = a + (z - a) * j / k, q = T + (b - b0) * spb; if (q > T + m && q < T + dur - m) G.linearRampToValueAtTime(n * e(b), q); } }; if (c.fi > 0 && b0 < iniB + c.fi) K(Math.max(iniB, b0), iniB + c.fi); if (c.fo > 0) { const a = iniB + X - c.fo, q = T + (a - b0) * spb; if (q > T + m && q < T + dur - m) G.linearRampToValueAtTime(n * e(a), q); K(Math.max(a, b0), iniB + X); }
    const F = T + dur; if (dur > 2 * m) { G.linearRampToValueAtTime(n * e(b0 + (dur - m) / spb), F - m); G.linearRampToValueAtTime(0, F); } cad(s, g, ch.ent); s.start(T, pos, dur * r + .01);
    const v = { ch, t: T, guia: s, ult: g, aud: 1, fin: F, parar: Q => { if (Q >= F) return; Q = Math.max(Q, T); G.cancelScheduledValues(Q); G.setTargetAtTime(0, Q, .003); try { s.stop(Q + .02); } catch { } } }; this.voces.add(v); s.onended = () => { this.voces.delete(v); g.disconnect(); };
  }
  /* ---------- transporte ---------- */
  tiempo(b) { return this.t0 + (b - this.b0) * 60 / this.P.bpm; }
  pulsoDe(t) { return this.b0 + (t - this.t0) * this.P.bpm / 60; }
  /** Lo que está saliendo ahora por los parlantes. El reloj del audio avanza a saltos (de a un colchón entero); con la marca del navegador el cursor va parejo. */
  ahora() { const c = this.ctx, a = c.currentTime - (c.outputLatency || 0), o = c.getOutputTimestamp?.(); if (o?.contextTime > 0 && o.performanceTime > 0) { const t = o.contextTime + (performance.now() - o.performanceTime) / 1000; if (Math.abs(t - a) < .3) return t; } return a; }
  get pulso() { if (!this.sonando) return this.quieto || 0; const t = this.ahora(); let h = this.hist; while (h.length > 1 && t >= h[1][0]) h.shift(); return Math.max(h[0][1] + (t - h[0][0]) * this.P.bpm / 60, h[0][1] - .001); }
  tocar(b) { const c = this.ctx; this.parar(1); this.sonando = true; this.t0 = c.currentTime + (this.op.offline ? 0 : .07); this.b0 = this.hasta = b; this.corr = -b; this.hist = [[this.t0, b]]; this.nuevo = true; if (!this.op.offline) this.tic(); }
  parar(sigue) { if (!this.sonando) return; const b = this.pulso; this.sonando = false; this.quieto = b; const t = this.ctx.currentTime; for (const v of this.voces) v.parar(t, .05); if (!sigue) { for (const id in this.ses) delete this.ses[id]; for (const ch of this.canales()) ch.sesion = 0; } this.reposo(b); }
  canales() { return [...this.pis.values(), this.maestro]; }
  tic() { this.dormir(); if (!this.sonando) return; const h = this.pulsoDe(this.ctx.currentTime + (globalThis.document?.hidden ? 1.6 : this.op.aire || .16)); if (h > this.hasta) this.tramo(h); }
  /** Programa todo lo que suena hasta el pulso h, dando la vuelta en el bucle. */
  tramo(h) {
    const B = this.op.offline ? null : this.P.bucle, enB = B?.on && B.b > B.a && this.hasta < B.b - 1e-6; let v = 0;
    while (h > this.hasta + 1e-9) { const fin = enB ? Math.min(h, B.b) : h; this.pasar(this.hasta, fin, this.nuevo); this.nuevo = false; this.hasta = fin; if (enB && fin >= B.b - 1e-9) { const t = this.tiempo(B.b), s = B.b - B.a; for (const w of this.voces) if (w.aud || !w.suelto) { if (!w.ch.sesion || !w.aud) w.parar(t, .03); } this.t0 = t; this.b0 = this.hasta = B.a; this.corr += s; h -= s; this.hist.push([t, B.a]); this.nuevo = true; if (++v > 64) break; } else break; }
  }
  pasar(a, b, nuevo) {
    const gol = new Map(); for (const ch of this.pis.values()) this.tramoPista ? this.tramoPista(ch, a, b, nuevo, gol) : this.pistaTramo(ch, a, b, nuevo, gol); if (this.metro && !this.op.offline) for (let k = Math.ceil(a - 1e-6); k < b - 1e-6; k++) this.golpeClic(this.tiempo(k), k % 4 == 0);
    for (const ch of this.canales()) { if (ch.duerme) { for (const d of ch.fx.values()) if (d.golpe) d.ul = gol.get(d.f.p.fuente)?.at(-1) ?? (nuevo ? undefined : d.ul); continue; } const r = ch.recien; ch.recien = 0; if (ch.frio) { this.curvas(ch, a, b, nuevo || r, true); for (const d of ch.fx.values()) if (d.golpe) d.ul = gol.get(d.f.p.fuente)?.at(-1) ?? (nuevo ? undefined : d.ul); continue; } this.curvas(ch, a, b, nuevo || r); for (const d of ch.fx.values()) if (d.onda) this.ondear(ch, d, a, b, nuevo || r, gol, r && !nuevo); }
  }
  golpeClic(t, f) { const o = N_(this.ctx, 'Oscillator', { frequency: f ? 1760 : 1175 }), g = N_(this.ctx, 'Gain'); g.gain.setValueAtTime(.6, t); g.gain.setTargetAtTime(0, t, .012); cad(o, g, this.clic); o.start(t); o.stop(t + .08); o.onended = () => g.disconnect(); }
  pistaTramo(ch, a, b, nuevo, gol, mudo = this.op.callados?.has(ch.p.id)) {
    const p = ch.p, G = []; const nota = (t, d, m, v) => { if (!mudo) this.voz(ch, this.tiempo(t), d * 60 / this.P.bpm, m, v); if (p.inst?.tipo != 'bateria' || m == 36) G.push(t); }, uno = (c, ini, x, y, cu) => { if (c.audio) audiosDe(c, ini, x, y, (t, d, o) => { if (!mudo) this.sonarAudio(ch, c, this.tiempo(t), d, o, ini); if (!c.largo || c.largo < 1) G.push(t); }, cu); else notasDe(c, ini, x, y, nota, cu && p.inst?.tipo != 'bateria'); };
    const S = this.ses[p.id], k = this.corr; let desde = a;
    if (S) { // sesión: lo que se lanza desde la grilla reemplaza al arreglo; sus tiempos van en pulsos corridos
      const A = a + k, B = b + k; for (let i = 0; i < S.length; i++) { const e = S[i], z = S[i + 1]?.en ?? 1e9; if (z <= A || e.en >= B) continue; const x = Math.max(A, e.en), y = Math.min(B, z); if (i == 0 && e.en > A && !e.previa) { } if (e.en >= A - 1e-9 && !e.dada) { e.dada = 1; for (const w of this.voces) if (w.ch == ch) w.parar(this.tiempo(e.en - k), .03); ch.sesion = !!e.c || e.stop; } if (e.c) { const c = { ...e.c, dur: undefined }; uno(c, e.en - k, x - k, y - k, false); if (nuevo && e.en < A && !c.audio) { } } }
      while (S.length > 1 && S[1].en <= a + k) S.shift(); desde = Math.min(b, Math.max(a, S[0].en - k)); if (desde > a && !ch.sesion) { for (const c of p.clips) if (c.ini < desde && c.ini + c.dur > a) uno(c, c.ini, a, desde, nuevo); }
    } else for (const c of p.clips || []) if (c.ini < b && c.ini + c.dur > a) uno(c, c.ini, a, b, nuevo);
    gol.set(p.id, G.sort((x, y) => x - y));
  }
  curvas(ch, a, b, nuevo, mezcla) {
    const AU_ = autoDe(ch.p); for (const k in AU_) { if (mezcla && k.includes('.')) continue; const C = AU_[k]; if (!C.length) continue; const o = this.objetivo(ch, k); if (!o) continue; const [L, s] = o, X = [a]; const paso = .125; for (let x = Math.ceil(a / paso + 1e-6) * paso; x < b - 1e-6; x += paso) if (x >= C[0][0] - paso && x <= C.at(-1)[0] + paso) X.push(x); for (const q of C) if (q[0] > a && q[0] < b) X.push(q[0] - 1e-4, q[0]); if (C.mod) puntosMod(C.mod, a, b, X); X.push(b); X.sort((x, y) => x - y);
      for (const [par, f] of L) { let ant = null, tq = null; X.forEach((x, i) => { const v = desnorm(s, valorEn(C, x)), y = f ? f(v) : v, t = this.tiempo(x); if (i == 0) { if (nuevo) { par.cancelScheduledValues(t); par.setValueAtTime(y, t); } } else if (y !== ant || i == X.length - 1) { if (tq != null) par.linearRampToValueAtTime(ant, tq); par.linearRampToValueAtTime(y, t); tq = null; } else tq = t; ant = y; }); }   /* tq: hasta dónde estuvo quieta; sin ese punto, un salto después de un rato quieto se volvía una rampa larga */ ch.aut[k] = 1; }
  }
  ondear(ch, d, a, b, nuevo, gol, sigue) {
    const q = { ...d.f.p }, paso = d.fina(q); if (!paso) { if (nuevo) for (const [par, f] of d.onda) par.setValueAtTime(f(a, q, this, d.ul), this.tiempo(a)); return; } const G = d.golpe && q.fuente != 'pulso' ? gol.get(q.fuente) || [] : [], X = [a], u0 = 60 / this.P.bpm; if (nuevo && !sigue) d.ul = undefined; for (let x = Math.ceil(a / paso + 1e-6) * paso; x < b - 1e-7; x += paso) X.push(x); if (d.golpe) { const Q = q.fuente == 'pulso' ? [] : G; if (q.fuente == 'pulso') for (let x = Math.ceil(a / q.cada - 1e-6) * q.cada; x < b; x += q.cada) Q.push(x); for (const g of Q) X.push(g, g + .003 / u0); } else if (d.f.tipo == 'puerta' || d.f.p.forma && d.f.p.forma != 'seno') for (let x = Math.ceil(a / q.cada - 1e-6) * q.cada; x < b; x += q.cada) for (const e of d.f.tipo == 'puerta' ? [0, q.cada * q.largo] : [0, q.cada / 2]) X.push(x + e, x + e + .002 / u0); X.push(b); X.sort((x, y) => x - y);
    const AU_ = autoDe(ch.p), E = Object.keys(AU_).filter(k => k.startsWith(d.f.id + '.') && AU_[k].length); let ul = d.ul, g = 0, ut = -1; for (const x of X) { if (x > b + 1e-9 || x < a - 1e-9 || x - ut < 1e-5 && ut >= 0) continue; for (const k of E) { const s = EFECTOS[d.f.tipo].p[k.split('.')[1]]; q[k.split('.')[1]] = desnorm(s, valorEn(AU_[k], x)); } while (g < G.length && G[g] <= x + 1e-9) ul = G[g++]; const t = this.tiempo(x); for (const [par, f] of d.onda) { const v = f(x, q, this, ul); if (nuevo && ut < 0) { par.cancelScheduledValues(t); par.setValueAtTime(v, t); } else par.linearRampToValueAtTime(v, t); } ut = x; } if (!isNaN(ul)) d.ul = ul;
  }
  /** A qué perilla real apunta una curva: 'vol', 'idEfecto.f', 'inst.corte'. */
  objetivo(ch, k) { if (ch.par[k]) return [ch.par[k], CTL_PISTA[k]]; const [i, q] = k.split('.'); if (i == 'inst') { const L = ch.inst?.par[q]; return L && [L, INSTR[ch.p.inst.tipo].p[q]]; } const d = ch.fx.get(i); return d?.par[q] && [d.par[q], EFECTOS[d.f.tipo].p[q]]; }
  /** Al parar o mover el cursor: cada perilla queda donde dice su curva. */
  reposo(b) { const t = this.ctx.currentTime; for (const ch of this.canales()) { const AU_ = autoDe(ch.p); for (const k in AU_) { const o = this.objetivo(ch, k), C = AU_[k]; if (o && C.length) for (const [par, f] of o[0]) { const v = desnorm(o[1], valorEn(C, b)); par.cancelScheduledValues(t); par.setTargetAtTime(f ? f(v) : v, t, .01); } } for (const d of ch.fx.values()) for (const [par] of d.onda || []) { par.cancelScheduledValues(t); par.setTargetAtTime(d.f.tipo == 'bombeo' || d.f.tipo == 'temblor' && par === d.onda[0][0] || d.f.tipo == 'puerta' ? 1 : 0, t, .01); } } }
  /* ---------- cambios mientras suena ---------- */
  poner(id, k, v) { if (this.op.fluido && k.includes('.')) Fluido.tocada(id); const ch = id == 'maestro' ? this.maestro : this.pis.get(id), o = ch && this.objetivo(ch, k); if (o && !(this.sonando && (ch.p.auto?.[k]?.length || ch.p.mod?.[k]))) this.fijar(o[0], v, this.ctx.currentTime); }
  /** Compara el proyecto con lo que está armado y rehace solo lo que cambió. */
  poneteAlDia(P) {
    const bpm = this.P.bpm != P.bpm; if (bpm && this.sonando) { const t = this.ctx.currentTime + .03, b = this.pulsoDe(t); this.P = P; this.t0 = t; this.b0 = b; } this.P = P; const t = this.ctx.currentTime;
    for (const [id, ch] of this.pis) if (!P.pistas.some(p => p.id == id)) { for (const v of this.voces) if (v.ch == ch) v.parar(t); ch.sal.disconnect(); ch.ent.disconnect(); this.pis.delete(id); }
    for (const p of [...P.pistas, P.maestro]) {
      const m = p === P.maestro; let ch = m ? this.maestro : this.pis.get(p.id); const fc = m ? '' : JSON.stringify([p.clips, P.bpm, this.sonando, p.clips.map(c => c.audio && P.audios[c.audio]).map(a => a && [a.bpm, a.cero, a.marcas?.[0]])]), fi = JSON.stringify([p.inst?.tipo, P.bpm, p.inst?.zona]);
      if (!ch) { ch = this.canal(p); this.pis.set(p.id, ch); ch.fc = fc; ch.fi = fi; if (this.sonando) this.repasar(ch); continue; }
      ch.p = p; if (ch.fi != null && ch.fi != fi) { for (const v of this.voces) if (v.ch == ch && !v.aud) v.parar(t); this.instrumento(ch); } ch.fi = fi; if (this.firma(p) != ch.firma) { this.cadena(ch); ch.nueva = 1; } else (p.fx || []).forEach(f => { const d = ch.fx.get(f.id); if (d) d.f = f; });
      const AU_ = autoDe(p); for (const k in ch.par) if (!AU_[k]?.length || !this.sonando) this.fijar(ch.par[k], p[k] ?? CTL_PISTA[k][3], t); for (const d of ch.fx.values()) for (const k in d.par) if (!AU_[d.f.id + '.' + k]?.length || !this.sonando) this.fijar(d.par[k], d.f.p[k], t); if (ch.inst) for (const k in ch.inst.par) if (!AU_['inst.' + k]?.length || !this.sonando) this.fijar(ch.inst.par[k], p.inst.p[k], t);
      for (const k in ch.aut) if (!AU_[k]?.length) { delete ch.aut[k]; const o = this.objetivo(ch, k); if (o) { for (const [par] of o[0]) par.cancelScheduledValues(t); const [i, q] = k.split('.'); this.fijar(o[0], q ? (i == 'inst' ? p.inst.p[q] : p.fx.find(f => f.id == i)?.p[q]) : p[k], t); } }
      if (!m && this.sonando && ch.fc != null && ch.fc != fc && !ch.sesion) this.repasar(ch); ch.fc = fc;
      const fa = JSON.stringify([p.auto || {}, p.mod && [p.mod, p.vol, p.pan, p.envA, p.envB, p.inst?.p, p.fx.map(f => f.p)]]) + (ch.nueva || ''); if (this.sonando && (ch.fa != fa || ch.nueva)) { const a = this.pulsoDe(t + .005); if (a < this.hasta) { this.curvas(ch, a, this.hasta, true); for (const d of ch.fx.values()) if (d.onda) { const u = d.ul; this.ondear(ch, d, a, this.hasta, true, new Map()); d.ul = u; } } } ch.nueva = 0; ch.fa = fa;
    }
    this.rutas(); if (!this.sonando) this.reposo(this.quieto || 0);
  }
  /** Reprograma una pista desde ya, sin cortar las demás. */
  repasar(ch) {
    const t = this.ctx.currentTime + .015, a = Math.max(this.b0, this.pulsoDe(t)), G = new Map(), listo = this.op.fluido && (ch.frio || Fluido.dar(ch.p.id, Math.floor(a / TR + 1e-9)));
    for (const v of this.voces) if (v.ch == ch && !v.dedo && (v.aud || listo || v.t > t)) v.parar(t, .02); if (a >= this.hasta) return;
    if (!listo) return this.pistaTramo(ch, a, this.hasta, ch.p.clips.some(c => c.audio), G);
    this.tramoPista(ch, a, this.hasta, true, G); ch.recien = 0; this.curvas(ch, a, this.hasta, true, ch.frio); if (!ch.frio) for (const d of ch.fx.values()) if (d.onda) this.ondear(ch, d, a, this.hasta, true, new Map(), true);
  }
  /** Lanza un clip de la grilla en el próximo comienzo de `cuant` pulsos. c = null: silencio; undefined: vuelve al arreglo. */
  lanzar(id, c, cuant = 4) { const ch = this.pis.get(id); if (!ch) return; if (!this.sonando) this.tocar(this.quieto || 0); const r = this.hasta + this.corr + .02, en = cuant ? Math.ceil((r - 1e-6) / cuant) * cuant : r; let S = this.ses[id] ||= []; while (S.length && S.at(-1).en >= en - 1e-6 && !S.at(-1).dada) S.pop(); if (c === undefined) { S.length ? S.push({ en, vuelve: 1 }) : delete this.ses[id]; setTimeout(() => { if (this.ses[id]?.at(-1)?.vuelve) { delete this.ses[id]; ch.sesion = 0; for (const v of this.voces) if (v.ch == ch) v.parar(this.ctx.currentTime); this.repasar(ch); } }, Math.max(0, (this.tiempo(en - this.corr) - this.ctx.currentTime) * 1000)); return en; } S.push({ en, c, stop: !c }); return en; }
}
