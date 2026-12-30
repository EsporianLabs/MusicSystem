/* Separa una canción en voz, batería, bajo, guitarra, piano y el resto, y pasa un sonido a notas. Todo en la compu de quien lo usa.
   Demucs v4 (Meta AI, MIT) y Basic Pitch (Spotify, Apache 2.0) corren con ONNX Runtime (Microsoft, MIT): en la placa de video si hay, si no en el procesador. */
importScripts('lib/ort.webgpu.min.js');
const T = 343980, FF = 4096, HOP = 1024, CU = 336, BI = 2048, RE = 1536;             // 7,8 segundos por tanda
let ses = {}, base = 'modelos/', donde;
const pieza = async (f, avisa) => { const r = await fetch(base + f); if (!r.ok) throw Error('No se pudo bajar el separador'); if (!avisa || !r.body) return new Uint8Array(await r.arrayBuffer()); const L = r.body.getReader(), P = []; for (; ;) { const { done, value } = await L.read(); if (done) break; P.push(value); avisa(value.length); } return new Uint8Array(await new Blob(P).arrayBuffer()); };
async function motor() {
  if (motor.p) return motor.p; return motor.p = (async () => { ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1; ort.env.wasm.wasmBinary = (await pieza('ort.bin')).buffer; ort.env.wasm.wasmPaths = { mjs: self.LOCAL_MJS || new URL('lib/ort-wasm-simd-threaded.asyncify.mjs', self.location.href).href }; ort.env.logLevel = 'error'; })();
}
async function abrir({ placa }, avisa) {
  await motor(); const M = await (await fetch(base + 'modelos.json')).json(); let b = 0; const P = []; for (const f of M.partes) P.push(await pieza(f, n => avisa({ baja: (b += n) / M.bytes }))); const u = new Uint8Array(M.bytes); let o = 0; for (const p of P) { u.set(p, o); o += p.length; }
  if (placa && navigator.gpu) try { const a = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }); if (a && !a.info?.isFallbackAdapter) { ses.sep = await ort.InferenceSession.create(u, { executionProviders: ['webgpu'], graphOptimizationLevel: 'all' }); donde = 'placa'; } } catch (e) { ses.sep = null; }
  if (!ses.sep) { ses.sep = await ort.InferenceSession.create(u, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }); donde = 'procesador'; } return { donde, fuentes: M.fuentes };
}
/* ---------- Fourier de 4096 puntos, de a dos señales reales juntas ---------- */
const CO = new Float64Array(FF / 2), SE = new Float64Array(FF / 2), VE = new Float64Array(FF), REV = new Uint16Array(FF); for (let i = 0; i < FF / 2; i++) { CO[i] = Math.cos(2 * Math.PI * i / FF); SE[i] = -Math.sin(2 * Math.PI * i / FF); } for (let i = 0; i < FF; i++) { VE[i] = .5 - .5 * Math.cos(2 * Math.PI * i / FF); let r = 0; for (let k = 0; k < 12; k++) r |= (i >> k & 1) << 11 - k; REV[i] = r; }
function fft(a, b, inv) { for (let i = 0; i < FF; i++) { const j = REV[i]; if (j > i) { let t = a[i]; a[i] = a[j]; a[j] = t; t = b[i]; b[i] = b[j]; b[j] = t; } } for (let n = 2; n <= FF; n <<= 1) { const h = n >> 1, s = FF / n; for (let i = 0; i < FF; i += n) for (let k = 0, w = 0; k < h; k++, w += s) { const c = CO[w], d = inv ? -SE[w] : SE[w], p = i + k, q = p + h, x = a[q] * c - b[q] * d, y = a[q] * d + b[q] * c; a[q] = a[p] - x; b[q] = b[p] - y; a[p] += x; b[p] += y; } } }
const A = new Float64Array(FF), B = new Float64Array(FF), K = 1 / 64;
const espejo = (i, n) => { while (i < 0 || i >= n) i = i < 0 ? -i : 2 * (n - 1) - i; return i; };
function ida(L, R) {              // igual que Demucs: relleno en espejo dos veces, ventana de Hann, sin la frecuencia más alta
  const m = new Float32Array(4 * BI * CU), n = L.length, N1 = RE * 2 + CU * HOP, x = i => espejo(espejo(i, N1) - RE, n);
  for (let t = 0; t < CU; t++) { const o = (t + 2) * HOP - FF / 2; for (let i = 0; i < FF; i++) { const j = x(o + i); A[i] = L[j] * VE[i]; B[i] = R[j] * VE[i]; } fft(A, B); for (let k = 0; k < BI; k++) { const q = (FF - k) % FF, a = A[k], b = B[k], c = A[q], d = B[q]; m[k * CU + t] = (a + c) / 2 * K; m[(BI + k) * CU + t] = (b - d) / 2 * K; m[(2 * BI + k) * CU + t] = (b + d) / 2 * K; m[(3 * BI + k) * CU + t] = (c - a) / 2 * K; } } return m;
}
const PESO = (() => { const w = new Float64Array(CU * HOP + FF); for (let t = 0; t < CU + 4; t++) for (let i = 0; i < FF; i++) { const j = (t - 2) * HOP + i; if (j >= 0 && j < w.length) w[j] += VE[i] ** 2; } return w; })();
function vuelta(X, o, L, R) {     // suma al resultado la fuente que empieza en o
  const y = [new Float64Array(CU * HOP + FF), new Float64Array(CU * HOP + FF)];
  for (let t = 0; t < CU; t++) { A[BI] = B[BI] = 0; for (let k = 0; k < BI; k++) { const a = X[o + k * CU + t], b = k ? X[o + (BI + k) * CU + t] : 0, c = X[o + (2 * BI + k) * CU + t], d = k ? X[o + (3 * BI + k) * CU + t] : 0; A[k] = a - d; B[k] = b + c; if (k) { A[FF - k] = a + d; B[FF - k] = c - b; } } fft(A, B, 1); const s = t * HOP; for (let i = 0; i < FF; i++) { y[0][s + i] += A[i] * VE[i]; y[1][s + i] += B[i] * VE[i]; } }
  // el cuadro t arranca en (t+2)*1024 - 2048 - 1536 = t*1024 - 1536 del tramo original
  const e = 64 / FF; for (let i = 0; i < T; i++) { const j = i + RE, w = PESO[j]; L[i] += y[0][j] * e / w; R[i] += y[1][j] * e / w; }
}
const hacer = {
  abrir: (a, avisa) => abrir(a, avisa),
  /** Una tanda: entran 7,8 segundos ya normalizados, salen seis pares de canales. */
  async tanda({ L, R }) {
    const mix = new Float32Array(2 * T); mix.set(L); mix.set(R, T); const r = await ses.sep.run({ mix: new ort.Tensor('float32', mix, [1, 2, T]), mag: new ort.Tensor('float32', ida(L, R), [1, 4, BI, CU]) }), f = r.frec.data, t = r.tiempo.data, S = []; for (let s = 0; s < 6; s++) { const a = Float32Array.from(t.subarray(2 * s * T, (2 * s + 1) * T)), b = Float32Array.from(t.subarray((2 * s + 1) * T, (2 * s + 2) * T)); vuelta(f, s * 4 * BI * CU, a, b); S.push([a, b]); } return [S, S.flat().map(x => x.buffer)];
  },
  /** Notas de un sonido: qué teclas suenan y cuándo. mono a 22050 Hz. */
  async notas({ mono, minimo = 58, umbral = .5, piso = .3 }) {
    await motor(); ses.nota ||= await ort.InferenceSession.create(await pieza('notas.bin'), { executionProviders: ['wasm'] }); const W = 43844, so = 30, paso = W - so * 256, x = new Float32Array(mono.length + so * 128); x.set(mono, so * 128); const O = [], F = []; const cuadros = Math.floor(mono.length * 86 / 22050), ent = ses.nota.inputNames[0];
    for (let i = 0; i < x.length; i += paso) { const v = new Float32Array(W); v.set(x.subarray(i, i + W)); const r = await ses.nota.run({ [ent]: new ort.Tensor('float32', v, [1, W, 1]) }), S = Object.values(r).filter(t => t.dims[2] == 88), f = r['StatefulPartitionedCall:1'] || S[0], o = r['StatefulPartitionedCall:2'] || S[1]; for (let q = so / 2; q < f.dims[1] - so / 2; q++) { F.push(f.data.slice(q * 88, q * 88 + 88)); O.push(o.data.slice(q * 88, q * 88 + 88)); } }
    const n = Math.min(F.length, cuadros), dt = 256 / 22050; let mo = 0, md = 0; const D = Array.from({ length: n }, (_, t) => { const d = new Float32Array(88); if (t >= 2) for (let k = 0; k < 88; k++) { d[k] = Math.max(0, Math.min(F[t][k] - F[t - 1][k], F[t][k] - F[t - 2][k])); md = Math.max(md, d[k]); } for (let k = 0; k < 88; k++) mo = Math.max(mo, O[t][k]); return d; }); for (let t = 0; t < n; t++) for (let k = 0; k < 88; k++) O[t][k] = Math.max(O[t][k], md ? D[t][k] * mo / md : 0);
    const P = []; for (let t = n - 2; t > 0; t--) for (let k = 0; k < 88; k++) if (O[t][k] >= umbral && O[t][k] > O[t - 1][k] && O[t][k] > O[t + 1][k]) P.push([t, k]); const E = F.slice(0, n).map(v => v.slice()), N = [], min = Math.max(4, Math.round(minimo / 1000 / dt));
    for (const [t, k] of P) { let i = t + 1, q = 0; while (i < n - 1 && q < 11) { if (E[i][k] < piso) q++; else q = 0; i++; } i -= q; if (i - t <= min) continue; let s = 0; for (let j = t; j < i; j++) { s += F[j][k]; E[j][k] = 0; if (k < 87) E[j][k + 1] = 0; if (k) E[j][k - 1] = 0; } N.push([t * dt, (i - t) * dt, k + 21, s / (i - t)]); } return [N.sort((a, b) => a[0] - b[0] || a[2] - b[2])];
  }
};
self.onmessage = async ({ data: { id, que, ...a } }) => { try { if (a.base) base = a.base; const r = await hacer[que](a, x => self.postMessage({ id, avance: x })), [v, t] = Array.isArray(r) ? r : [r]; self.postMessage({ id, r: v }, t || []); } catch (e) { self.postMessage({ id, error: String(e?.message || e) }); } };
