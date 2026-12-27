/* Cuentas pesadas, fuera del hilo de la pantalla: estirar, analizar, masterizar y armar WAV, MP3 y ZIP. */
importScripts('lib/stretch.js');
let modulo;
const hacer = {
  /** Cambia tempo y tono por separado. mapa: [[segundo de salida, segundo de origen], …] ordenado; entre puntos, línea recta. */
  async estirar({ canales, sr, mapa, semis, largo }) {
    const M = modulo ||= await SignalsmithStretch(); if (!M._listo) { M._main(); M._listo = 1; }
    const C = canales.length, N = canales[0].length, B = 512, L = 1 << 14, sal = canales.map(() => new Float32Array(largo));
    M._presetDefault(C, sr); M._reset(); M._setTransposeSemitones(semis, 8000 / sr);
    const p = M._setBuffers(C, L), li = M._inputLatency(), lo = M._outputLatency();
    let j = 0;
    const f = t => { while (j < mapa.length - 2 && t > mapa[j + 1][0]) j++; while (j > 0 && t < mapa[j][0]) j--; const a = mapa[j], b = mapa[j + 1]; return a[1] + (t - a[0]) * (b[1] - a[1]) / (b[0] - a[0]); };
    let i = -Math.ceil(16384 / B) * B, q = Math.round(f((i + lo) / sr) * sr) + li;
    for (; i < largo; i += B) {
      const z = Math.round(f((i + B + lo) / sr) * sr) + li, n = Math.max(0, Math.min(L, z - q)), H = M.HEAP8.buffer;
      for (let c = 0; c < C; c++) { const v = new Float32Array(H, p + 4 * L * c, n); v.fill(0); const a = Math.max(0, q), b = Math.min(N, q + n); if (b > a) v.set(canales[c].subarray(a, b), a - q); }
      M._process(n, B); q += n;
      const d = i;
      for (let c = 0; c < C; c++) { const v = new Float32Array(M.HEAP8.buffer, p + 4 * L * (C + c), B); for (let k = Math.max(0, -d); k < B && d + k < largo; k++) sal[c][d + k] = v[k]; }
    }
    return [{ canales: sal }, sal.map(x => x.buffer)];
  },
  async analizar({ mono, sr }) { return [analizar(mono, sr)]; },
  async medir({ canales, sr }) { return [{ lufs: lufs(canales, sr), pico: picoReal(canales) }]; },
  async masterizar({ canales, sr, objetivo, techo }) { const r = masterizar(canales, sr, objetivo, techo); return [{ canales, ...r }, canales.map(x => x.buffer)]; },
  async wav({ canales, sr, bits }) { const b = wav(canales, sr, bits); return [b, [b]]; },
  async mp3({ canales, sr, kb }) {
    if (!self.lamejs) importScripts('lib/lame.js');
    const e = new lamejs.Mp3Encoder(2, sr, kb || 320), L = ent16(canales[0]), R = ent16(canales[1] || canales[0]), T = [];
    for (let i = 0; i < L.length; i += 1152 * 40) { const x = e.encodeBuffer(L.subarray(i, i + 1152 * 40), R.subarray(i, i + 1152 * 40)); if (x.length) T.push(new Uint8Array(x)); if (i % (1152 * 400) == 0) self.postMessage({ avance: i / L.length }); }
    T.push(new Uint8Array(e.flush())); const u = new Uint8Array(T.reduce((a, x) => a + x.length, 0)); let k = 0; for (const x of T) { u.set(x, k); k += x.length; } return [u.buffer, [u.buffer]];
  },
  async crc({ datos }) { return [crc(new Uint8Array(datos))]; }
};
self.onmessage = async ({ data: { id, que, ...a } }) => {
  if (que == 'reloj') { clearInterval(self.rl); if (a.ms) self.rl = setInterval(() => self.postMessage('tic'), a.ms); return; }
  try { const [r, t] = await hacer[que](a); self.postMessage({ id, r }, t || []); } catch (e) { self.postMessage({ id, error: String(e?.message || e) }); }
};

const ent16 = x => { const y = new Int16Array(x.length); for (let i = 0; i < x.length; i++) y[i] = Math.max(-32768, Math.min(32767, Math.round(x[i] * 32767 + Math.random() - Math.random()))); return y; };
function wav(C, sr, bits = 24) {
  const n = C[0].length, c = C.length, by = bits / 8, D = n * c * by, b = new ArrayBuffer(44 + D), v = new DataView(b), s = (o, t) => [...t].forEach((q, i) => v.setUint8(o + i, q.charCodeAt()));
  s(0, 'RIFF'); v.setUint32(4, 36 + D, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, bits == 32 ? 3 : 1, true); v.setUint16(22, c, true); v.setUint32(24, sr, true); v.setUint32(28, sr * c * by, true); v.setUint16(32, c * by, true); v.setUint16(34, bits, true); s(36, 'data'); v.setUint32(40, D, true);
  if (bits == 32) { for (let i = 0, o = 44; i < n; i++) for (let k = 0; k < c; k++, o += 4) v.setFloat32(o, C[k][i], true); return b; }
  if (bits == 16) { for (let i = 0, o = 44; i < n; i++) for (let k = 0; k < c; k++, o += 2) v.setInt16(o, Math.max(-32768, Math.min(32767, Math.round(C[k][i] * 32767 + Math.random() - Math.random()))), true); return b; }
  const u = new Uint8Array(b); for (let i = 0, o = 44; i < n; i++) for (let k = 0; k < c; k++) { const q = Math.max(-8388608, Math.min(8388607, Math.round(C[k][i] * 8388607))); u[o++] = q; u[o++] = q >> 8; u[o++] = q >> 16; } return b;
}
let tabla; function crc(u) { if (!tabla) { tabla = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ c >>> 1 : c >>> 1; tabla[i] = c; } } let c = -1; for (let i = 0; i < u.length; i++) c = tabla[(c ^ u[i]) & 255] ^ c >>> 8; return (c ^ -1) >>> 0; }

/* ---------- volumen percibido (LUFS, norma BS.1770) y pico real ---------- */
function kpeso(x, sr) {            // dos filtros: realce de agudos y corte de graves, como oye la gente
  const y = new Float32Array(x.length);
  let K = Math.tan(Math.PI * 1681.974450955533 / sr), Q = .7071752369554196, Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** .4996667741545416, a0 = 1 + K / Q + K * K;
  const b0 = (Vh + Vb * K / Q + K * K) / a0, b1 = 2 * (K * K - Vh) / a0, b2 = (Vh - Vb * K / Q + K * K) / a0, a1 = 2 * (K * K - 1) / a0, a2 = (1 - K / Q + K * K) / a0;
  K = Math.tan(Math.PI * 38.13547087602444 / sr); Q = .5003270373238773; a0 = 1 + K / Q + K * K; const c1 = 2 * (K * K - 1) / a0, c2 = (1 - K / Q + K * K) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, u1 = 0, u2 = 0, w1 = 0, w2 = 0;
  for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; const w = v - 2 * u1 + u2 - c1 * w1 - c2 * w2; u2 = u1; u1 = v; w2 = w1; w1 = w; y[i] = w; }
  return y;
}
function lufs(C, sr) {
  const K = C.map(x => kpeso(x, sr)), n = Math.round(.4 * sr), h = Math.round(.1 * sr), Z = [];
  const P = K.map(x => { const p = new Float64Array(x.length + 1); for (let i = 0; i < x.length; i++) p[i + 1] = p[i] + x[i] * x[i]; return p; });
  for (let i = 0; i + n <= C[0].length; i += h) { let z = 0; for (const p of P) z += (p[i + n] - p[i]) / n; Z.push(C.length == 1 ? 2 * z : z); }
  const L = z => -.691 + 10 * Math.log10(z || 1e-12), m = a => a.reduce((s, x) => s + x, 0) / a.length;
  let g = Z.filter(z => L(z) > -70); if (!g.length) return -Infinity; const u = L(m(g)) - 10; g = g.filter(z => L(z) > u); return L(m(g));
}
const FIR = (() => { const T = [], N = 12; for (let f = 0; f < 4; f++) { const h = []; let s = 0; for (let k = 0; k < N; k++) { const t = k - N / 2 + 1 - f / 4, w = .5 + .5 * Math.cos(Math.PI * t / (N / 2)); const v = (Math.abs(t) < 1e-9 ? 1 : Math.sin(Math.PI * t) / (Math.PI * t)) * Math.max(0, w); h.push(v); s += v; } T.push(h.map(v => v / s)); } return T; })();
function picos(C) {               // por muestra: el valor más alto entre esta y la siguiente, mirando 4 puntos intermedios
  const n = C[0].length, p = new Float32Array(n);
  for (const x of C) for (let i = 0; i < n; i++) { let a = Math.abs(x[i]); if (a > .3 && i > 6 && i < n - 7) for (let f = 1; f < 4; f++) { const h = FIR[f]; let s = 0; for (let k = 0; k < 12; k++) s += h[k] * x[i + k - 5]; s = Math.abs(s); if (s > a) a = s; } if (a > p[i]) p[i] = a; }
  return p;
}
const picoReal = C => { const p = picos(C); let m = 0; for (let i = 0; i < p.length; i++) if (p[i] > m) m = p[i]; return 20 * Math.log10(m || 1e-9); };

/** Lleva la mezcla al volumen pedido: recorta suave lo que sobra apenas y limita mirando 3 ms adelante. */
function limitar(C, g, techo, sr) {
  const n = C[0].length, k = .72 * techo, sup = 1.35 * techo;      // de k para arriba, curva suave
  const Y = C.map(x => { const y = new Float32Array(n); for (let i = 0; i < n; i++) { let v = x[i] * g, a = Math.abs(v); if (a > k) { a = k + (sup - k) * Math.tanh((a - k) / (sup - k)); v = v < 0 ? -a : a; } y[i] = v; } return y; });
  const p = picos(Y), A = Math.round(.003 * sr), G = new Float32Array(n), rel = Math.exp(-1 / (.09 * sr)), cola = new Int32Array(n + 1); let h = 0, t = 0;
  for (let i = 0; i < n + A; i++) {                                // mínimo de ganancia necesario en los próximos A
    if (i < n) { while (t > h && p[cola[t - 1]] <= p[i]) t--; cola[t++] = i; }
    const j = i - A; if (j < 0) continue; while (cola[h] < j) h++; G[j] = Math.min(1, techo / Math.max(p[cola[h]], 1e-9));
  }
  let e = 1; for (let i = 0; i < n; i++) { e = G[i] < e ? G[i] : 1 - (1 - e) * rel < G[i] ? 1 - (1 - e) * rel : G[i]; G[i] = e; }
  let s = 0; const S = new Float32Array(n); for (let i = 0; i < n + A; i++) { s += i < n ? G[i] : 1; if (i >= A) s -= G[i - A]; else if (i < A) { } const j = i; if (j < n) S[j] = (s + Math.max(0, A - 1 - i)) / A; }
  for (let i = 0; i < n; i++) { const q = Math.min(S[i], 1); for (const y of Y) y[i] *= q; }
  return Y;
}
function masterizar(C, sr, objetivo, techoDb) {
  const antes = lufs(C, sr), t = 10 ** ((techoDb - .1) / 20); if (!isFinite(antes)) return { antes, lufs: antes, pico: -Infinity };
  let g = objetivo - antes, Y, l, m = 0;
  for (let i = 0; i < 6; i++) { Y = limitar(C, 10 ** (g / 20), t, sr); l = lufs(Y, sr); if (Math.abs(l - objetivo) < .12) break; g += (objetivo - l) * 1.15; if (g - (objetivo - antes) > 9) { g = objetivo - antes + 9; if (m++) break; } }
  const p = picoReal(Y), q = Math.min(1, 10 ** ((techoDb - p) / 20)); C.forEach((x, c) => { for (let i = 0; i < x.length; i++) x[i] = Y[c][i] * q; });
  return { antes, lufs: l + 20 * Math.log10(q), pico: p + 20 * Math.log10(q), empuje: g };
}

/* ---------- tempo, primer tiempo, tonalidad ---------- */
function fft(re, im) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]];[im[i], im[j]] = [im[j], im[i]]; } }
  for (let l = 2; l <= n; l <<= 1) { const a = -2 * Math.PI / l, h = l >> 1; for (let k = 0; k < h; k++) { const c = Math.cos(a * k), s = Math.sin(a * k); for (let i = k; i < n; i += l) { const j = i + h, x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; } } }
}
function analizar(x0, sr0) {
  const q = Math.max(1, Math.round(sr0 / 22050)), sr = sr0 / q, n = Math.floor(x0.length / q), x = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < q; k++) s += x0[i * q + k]; x[i] = s / q; }
  const dur = n / sr, H = 256, W = 1024, F = Math.max(0, Math.floor((n - W) / H)); if (dur < 1.5 || F < 40) return { dur, bpm: 0, ...tonalidad(x, sr) };
  const nov = new Float32Array(F), bajo = new Float32Array(F), w = Float32Array.from({ length: W }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / W)), re = new Float32Array(W), im = new Float32Array(W); let ant = new Float32Array(40);
  const bor = Array.from({ length: 41 }, (_, i) => Math.round(1 + (W / 2 - 1) * (30 * (2 ** (i / 40 * 8.2)) - 30) / (30 * 2 ** 8.2 - 30)));
  for (let f = 0; f < F; f++) {
    for (let i = 0; i < W; i++) { re[i] = x[f * H + i] * w[i]; im[i] = 0; } fft(re, im); const ac = new Float32Array(40); let s = 0, l = 0;
    for (let b = 0; b < 40; b++) { let e = 0; for (let k = bor[b]; k < Math.max(bor[b] + 1, bor[b + 1]); k++) e += re[k] * re[k] + im[k] * im[k]; ac[b] = Math.log(1 + 40 * Math.sqrt(e)); const d = Math.max(0, ac[b] - ant[b]); s += d; if (b < 6) l += d; } nov[f] = f ? s : 0; bajo[f] = f ? l : 0; ant = ac;
  }
  const fr = sr / H, med = 40; let ma = 0; const lim = new Float32Array(F); for (let i = 0; i < F; i++) { ma += nov[i]; if (i >= med) ma -= nov[i - med]; lim[i] = Math.max(0, nov[i] - ma / Math.min(i + 1, med)); }
  let mx = 0; for (const v of lim) mx = Math.max(mx, v); if (mx < 1e-3) return { dur, bpm: 0, ...tonalidad(x, sr) };
  const ac = l => { let s = 0; const a = Math.floor(l), r = l - a; for (let i = 0; i + a + 1 < F; i++) s += lim[i] * (lim[i + a] * (1 - r) + lim[i + a + 1] * r); return s / (F - a); };
  let mejor = [0, 0]; for (let b = 70; b < 182; b += .5) { const l = 60 * fr / b, v = (ac(l) + .5 * ac(2 * l) + .25 * ac(4 * l) + .2 * ac(l / 2)) * Math.exp(-.5 * (Math.log2(b / 122) / .55) ** 2); if (v > mejor[0]) mejor = [v, b]; }
  const fase = b => { let c = 0, s = 0; const o = 2 * Math.PI * b / 60 / fr; for (let i = 0; i < F; i++) { c += lim[i] * Math.cos(o * i); s += lim[i] * Math.sin(o * i); } return [Math.hypot(c, s), Math.atan2(s, c)]; };
  let fino = [0, mejor[1]]; const paso = Math.min(.5, 6 / dur); for (let b = mejor[1] - 2.5; b < mejor[1] + 2.5; b += paso / 3) { const v = fase(b)[0] + .7 * fase(2 * b)[0]; if (v > fino[0]) fino = [v, b]; }
  let bpm = fino[1]; for (let k = paso / 3; k > .0004; k /= 2) for (const b of [bpm - k, bpm + k]) { const v = fase(b)[0] + .7 * fase(2 * b)[0]; if (v > fino[0]) { fino = [v, b]; bpm = b; } }
  // seguimiento pulso a pulso: para bandas que no tocan con metrónomo
  const per = 60 * fr / bpm, sc = new Float32Array(F), de = new Int32Array(F).fill(-1); for (let i = 0; i < F; i++) { let m = 0, j = -1; for (let k = Math.max(0, Math.round(i - 1.4 * per)); k < i - .65 * per; k++) { const v = sc[k] - 260 * mx * .02 * Math.log((i - k) / per) ** 2 * 5; if (v > m) { m = v; j = k; } } sc[i] = lim[i] + m; de[i] = j; }
  let e = F - 1; for (let i = Math.floor(F - per); i < F; i++) if (sc[i] > sc[e]) e = i; const pu = []; for (; e >= 0; e = de[e]) pu.unshift(e);
  const t = pu.map(p => { let a = lim[p - 1] || 0, b = lim[p], c = lim[p + 1] || 0, d = a - 2 * b + c; return (p + (d ? .5 * (a - c) / d : 0)) * H / sr + W / 2 / sr; });
  let sx = 0, sy = 0, xx = 0, xy = 0, N = t.length; t.forEach((v, i) => { sx += i; sy += v; xx += i * i; xy += i * v; }); const pend = (N * xy - sx * sy) / (N * xx - sx * sx), des = t.map((v, i) => v - (sy - pend * sx) / N - pend * i).sort((a, b) => Math.abs(a) - Math.abs(b)), err = Math.abs(des[Math.floor(.8 * N)] || 0);
  const fijo = err < .022 || N < 32; if (fijo && Math.abs(bpm - Math.round(bpm)) < Math.max(.06, 3 / dur)) bpm = Math.round(bpm);
  let cero, marcas = null; const fuerza = Array(4).fill(0);
  // el pico del cambio cae un poco antes del golpe real: se corrige buscando la subida de energía en la onda
  const ajuste = T => { const D = []; for (const s of T) { const a = Math.round((s - .03) * sr), b = Math.round((s + .035) * sr); if (a < 200 || b > n - 200) continue; let m = 0, j = 0, e0 = 0, e1 = 0; for (let i = a - 64; i < a; i++) e0 += x[i] ** 2; for (let i = a; i < a + 64; i++) e1 += x[i] ** 2; for (let i = a; i < b; i++) { const r = e1 - 2 * e0; if (r > m) { m = r; j = i; } e0 += x[i] ** 2 - x[i - 64] ** 2; e1 += x[i + 64] ** 2 - x[i] ** 2; } if (m > 1e-4) D.push(j / sr - s); } D.sort((a, b) => a - b); return D.length ? D[D.length >> 1] : 0; };
  if (fijo) {
    const T = 60 / bpm; let f = fase(bpm)[1] / (2 * Math.PI) * T + W / 2 / sr; f = ((f % T) + T) % T; const G = Array.from({ length: Math.floor((dur - f) / T) }, (_, i) => f + i * T); f += ajuste(G);
    G.forEach((s, i) => { const k = Math.round((s * sr - W / 2) / H); for (let d = -2; d < 3; d++) fuerza[i % 4] += (bajo[k + d] || 0) + .4 * (nov[k + d] || 0); }); let k = 0; fuerza.forEach((v, i) => { if (v > fuerza[k] * 1.04) k = i; }); if (dur < 40 && (f < .03 || T - f < .03)) k = f < .03 ? 0 : -1; cero = f + k * T; while (cero - 4 * T > -.02) cero -= 4 * T;
  } else {
    const a = ajuste(t), u = t.map((_, i) => { const j = Math.max(0, i - 2), k = Math.min(N, i + 3); let s = 0; for (let q = j; q < k; q++) s += t[q] - (q - i) * pend; return s / (k - j) + a; });
    t.forEach((s, i) => { const k = Math.round((s * sr - W / 2) / H); for (let d = -2; d < 3; d++) fuerza[i % 4] += (bajo[k + d] || 0) + .4 * (nov[k + d] || 0); }); let k = 0; fuerza.forEach((v, i) => { if (v > fuerza[k] * 1.04) k = i; });
    marcas = []; for (let i = k; i < N; i += 4) marcas.push([+u[i].toFixed(4), i - k]); cero = marcas[0]?.[0] ?? 0; bpm = 60 / pend; if (marcas.length < 3) marcas = null;
  }
  return { dur, bpm: +bpm.toFixed(3), cero: +cero.toFixed(4), marcas, fijo, ...tonalidad(x, sr) };
}
function tonalidad(x, sr) {
  const W = 8192, c = new Float64Array(12), re = new Float32Array(W), im = new Float32Array(W), F = Math.floor(x.length / W); if (F < 2) return { tono: null }; const sal = Math.max(1, Math.floor(F / 400));
  for (let f = 0; f < F; f += sal) { for (let i = 0; i < W; i++) { re[i] = x[f * W + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / W)); im[i] = 0; } fft(re, im); const v = new Float64Array(12); let s = 0; for (let k = Math.ceil(60 * W / sr); k < 2200 * W / sr; k++) { const m = Math.hypot(re[k], im[k]); if (m < Math.hypot(re[k - 1], im[k - 1]) || m < Math.hypot(re[k + 1], im[k + 1])) continue; const p = 69 + 12 * Math.log2(k * sr / W / 440); if (Math.abs(p - Math.round(p)) > .35) continue; v[((Math.round(p) % 12) + 12) % 12] += Math.sqrt(m); s += Math.sqrt(m); } if (s) for (let i = 0; i < 12; i++) c[i] += v[i] / s; }
  const M = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], m = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17], cor = (p, r) => { const a = [...c].reduce((s, v) => s + v, 0) / 12, b = p.reduce((s, v) => s + v, 0) / 12; let u = 0, v = 0, w = 0; for (let i = 0; i < 12; i++) { const y = c[(i + r) % 12] - a, z = p[i] - b; u += y * z; v += y * y; w += z * z; } return u / Math.sqrt(v * w || 1); };
  let b = [-2]; for (let r = 0; r < 12; r++) for (const [p, e] of [[M, 'mayor'], [m, 'menor']]) { const v = cor(p, r); if (v > b[0]) b = [v, r, e]; } return b[0] > .3 ? { tono: b[1], escala: b[2] } : { tono: null };
}
