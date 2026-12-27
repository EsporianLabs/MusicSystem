/* Reproducción fluida. El tema se va mezclando solo en segundo plano, de a 4 compases, con el mismo motor que suena en vivo.
   Al escuchar, los tramos listos suenan como una sola grabación (casi no usan procesador) y lo que se está cambiando pasa por el motor en vivo.
   Cada tramo lleva una huella de todo lo que lo afecta: si algo cambia, esa huella no coincide más y el tramo se vuelve a mezclar. */
const TR = 16, CRZ = 441, TOPEF = 115e6;
const huella = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const Fluido = {
  L: new Map(), K: [], van: new Set(), peso: 0, sucio: false, on: true,
  claves() {
    const Au = o => Object.entries(o.auto || {}).filter(e => e[1].length), base = JSON.stringify([P.bpm, P.maestro.fx, P.maestro.vol, P.maestro.pan, P.pistas.map(p => [p.id, p.tipo, p.inst, p.fx, Object.keys(CTL_PISTA).map(k => p[k]), p.mudo, p.solo, p.grupo])]), C = P.pistas.flatMap(p => (p.clips || []).map(c => [c.ini, c.ini + c.dur, p.id + JSON.stringify(c) + (c.audio ? JSON.stringify([P.audios[c.audio]?.bpm, P.audios[c.audio]?.cero, P.audios[c.audio]?.marcas?.[0]]) : '')])), U = [P.maestro, ...P.pistas].flatMap(p => Au(p).map(([k, c]) => [p.id + k, c])), H = huella(base);
    if (!C.length) return []; const n = Math.ceil((finTema() + TR / 2) / TR);
    return Array.from({ length: n }, (_, i) => { const a = i * TR - TR, b = i * TR + TR + .1; return huella(H + i + C.filter(c => c[0] < b && c[1] > a).map(c => c[2]).join() + U.map(([k, c]) => { let x = c.findIndex(q => q[0] >= a), y = c.findIndex(q => q[0] > b); x = x < 0 ? c.length - 1 : Math.max(0, x - 1); y = y < 0 ? c.length : y + 1; return k + JSON.stringify(c.slice(x, y)); }).join()); });
  },
  listo(k) { return this.on && !this.sucio && this.L.has(this.K[k]); },
  /** Algo cambió: huellas nuevas ya, y a mezclar cuando el usuario suelte. */
  cambio() { this.K = this.claves(); this.sucio = false; if (M?.viv === false) for (const v of M.voces) if (v.mez && this.K[v.k] !== v.clave) { M.aVivo(); break; } this.pinta(); clearTimeout(this.r); this.r = setTimeout(() => this.seguir(), 1200); },
  tocado() { this.sucio = true; if (M?.viv === false) M.aVivo(); },
  olvidar() { this.L.clear(); this.peso = 0; this.cambio(); },
  pinta() { const n = this.K.length, l = this.K.filter(k => this.L.has(k)).length, e = $('flu'); if (!e) return; e.textContent = !n ? '' : l == n ? 'Fluida ✓' : `Fluida ${Math.floor(100 * l / n)}%`; },
  seguir() {
    if (!this.on || this.pausa || this.sucio || grabando || !P) return; const max = (navigator.hardwareConcurrency || 2) >= 4 ? 2 : 1, act = Math.floor(pulsoAhora() / TR);
    while (this.van.size < max) { const F = this.K.map((k, i) => i).filter(i => !this.L.has(this.K[i]) && ![...this.van].some(v => v.K.includes(this.K[i]))); if (!F.length) return; const i0 = F.find(i => i >= act) ?? F[0], K = []; for (let i = i0; F.includes(i) && K.length < 4; i++) K.push(this.K[i]); const v = { K }; this.van.add(v); this.mezclar(i0, K, v).catch(e => { console.warn('fluido', e); v.mal = 1; }).finally(() => { this.van.delete(v); this.pinta(); if (!v.mal) this.seguir(); }); }
  },
  async mezclar(i0, K, v) {
    const Q = JSON.parse(JSON.stringify(P)); if (this.claves()[i0] !== K[0]) { v.mal = 1; return; } /* hay una perilla a medio mover */ await Banco.preparar(Q); await medirLatencias(SR); const spb = 60 / Q.bpm, g = x => Math.round(x * spb * SR), a = i0 * TR, b = a + K.length * TR, pre = Math.min(a, TR), c = new OfflineAudioContext(2, g(b) - g(a - pre) + SR, SR), O = new Motor(c, Q, Banco, { offline: true, haces: true }); O.tocar(a - pre);
    const lat = (O.atraso || 0) + (O.maestro.lat || 0), dur = c.length / SR, N = {}, T = [], X = new Float32Array(4096); for (const [id, ch] of O.pis) { const z = N_(c, 'Analyser', { fftSize: 4096 }); ch.mudo.connect(z); N[id] = [z, []]; }
    const da = t => { const x = Math.min(b + .5, O.pulsoDe(t + 1.5)); if (x > O.hasta) O.tramo(x); }; da(0);
    for (let t = .1; t < dur - .05; t += .1) { const q = Math.ceil(t * SR / 128) * 128 / SR; c.suspend(q).then(() => { da(q); T.push(q); for (const id in N) { N[id][0].getFloatTimeDomainData(X); let m = 0; for (let i = 0; i < 4096; i += 2) { const y = Math.abs(X[i]); if (y > m) m = y; } N[id][1].push(m); } c.resume(); }); }
    const R = await c.startRendering(), l = Math.round(lat * SR);
    K.forEach((k, j) => { if (!this.K.includes(k)) return; const s = g(a + j * TR) - g(a - pre) + l, n = g(a + j * TR + TR) - g(a + j * TR) + CRZ, d = [0, 1].map(q => { const x = R.getChannelData(q), o = new Int16Array(n); for (let i = 0; i < n; i++) { const y = (x[s + i] || 0) * 16383; o[i] = y > 32767 ? 32767 : y < -32768 ? -32768 : Math.round(y); } return o; }), niv = {}, t0 = s / SR, q0 = T.findIndex(t => t >= t0 + .05), q1 = q0 + Math.ceil(n / SR * 10); for (const id in N) { const L = N[id][1].slice(q0, q1); if (L.some(x => x > 1e-4)) niv[id] = Float32Array.from(L); }
      for (const [z, y] of this.L) { if (this.peso + n * 4 < TOPEF) break; if (!this.K.includes(z)) { this.L.delete(z); this.peso -= y.d[0].length * 4; } } if (this.peso + n * 4 > TOPEF) { v.mal = 1; return; } if (!this.L.has(k)) { this.L.set(k, { d, niv }); this.peso += n * 4; } });
  },
  buffer(k) { const { d } = this.L.get(this.K[k]), b = new AudioBuffer({ numberOfChannels: 2, length: d[0].length, sampleRate: SR }); for (let q = 0; q < 2; q++) { const o = b.getChannelData(q), x = d[q]; for (let i = 0; i < x.length; i++) o[i] = x[i] / 16383; } return b; },
  nivel(id, b) { const k = Math.floor(b / TR), x = this.L.get(this.K[k])?.niv[id]; return x?.[Math.floor((b - k * TR) * 60 / P.bpm * 10)] || 0; }
};
/* ---------- lo que el motor hace con los tramos listos ---------- */
const CANMEZ = { p: { clips: [], fx: [] }, aut: {} };
Object.assign(Motor.prototype, {
  retardo() { return (this.atraso || 0) + (this.maestro.lat || 0); },
  /** Deja oír o calla el motor en vivo, cruzando 20 ms. */
  oirVivo(si, t = this.ctx.currentTime) { const g = this.viva.gain; t = Math.max(t, this.ctx.currentTime); g.cancelScheduledValues(t); g.setTargetAtTime(si ? 1 : 0, t, .005); clearTimeout(this.corta); if (si) { if (!this.unido) { this.maestro.sal.connect(this.viva); this.unido = true; } } else this.corta = setTimeout(() => { if (this.viv === false && !this.tibio && !this.mano && this.unido) { this.maestro.sal.disconnect(this.viva); this.unido = false; } }, Math.max(0, t - this.ctx.currentTime) * 1000 + 150); },
  callarVivo(t) { for (const v of this.voces) if (!v.mez && !v.dedo) v.parar(t, .02); this.tibio = 0; this.esp = null; },
  trozo(a, b, nuevo) {
    const F = Fluido, k = Math.floor(a / TR + 1e-9), borde = a - k * TR < 1e-6, T = this.tiempo(a), hay = !Object.keys(this.ses).length && F.listo(k);
    if (hay && (nuevo || this.viv === false || borde && (F.listo(k + 1) || k + 1 >= F.K.length))) {
      if (this.viv !== false) { this.callarVivo(T); this.viv = false; if (!this.mano) this.oirVivo(0, T + this.retardo()); nuevo = nuevo || !borde; }
      if (nuevo || borde) this.sonarTramo(k, a - k * TR, a);
      if (!this.mano && b > (k + 1) * TR - 4 && !F.listo(k + 1) && k + 1 < F.K.length) { if (!this.tibio) { this.callarVivo(T); this.oirVivo(0); this.unido || (this.maestro.sal.connect(this.viva), this.unido = true); } this.enVivo(a, b, !this.tibio); this.tibio = 1; }
      else this.espiar(a, b, nuevo); return;
    }
    const frio = this.viv === false && !this.tibio; if (this.viv === false) { if (frio) this.callarVivo(T); for (const v of this.voces) if (v.mez && !borde) v.parar(T); this.oirVivo(1, T + this.retardo()); } this.viv = true; this.tibio = 0; this.enVivo(a, b, nuevo || frio);
  },
  sonarTramo(k, de, a) {
    const c = this.ctx, sr = c.sampleRate, spb = 60 / this.P.bpm, g0 = Math.round((this.tiempo(0) + this.retardo()) * sr), s0 = Math.round(k * TR * spb * sr), pos = Math.round(de * spb * sr), T = (g0 + s0 + pos) / sr, s = N_(c, 'BufferSource', { buffer: Fluido.buffer(k) }), g = N_(c, 'Gain', { gain: 0 }), m = CRZ / sr, fin = (g0 + s0 + s.buffer.length) / sr; if (fin - T < .02) return;
    g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(1, T + m); g.gain.setValueAtTime(1, Math.max(T + m, fin - m)); g.gain.linearRampToValueAtTime(0, fin); cad(s, g, this.fin); s.start(T, pos / sr);
    const v = { ch: CANMEZ, mez: 1, aud: 1, k, clave: Fluido.K[k], t: T, fin, guia: s, ult: g, parar: q => { q += this.retardo(); if (q >= fin) return; if (q <= T) q = T; g.gain.cancelScheduledValues(q); g.gain.setTargetAtTime(0, q, .005); try { s.stop(q + .04); } catch { } } }; this.voces.add(v); s.onended = () => { this.voces.delete(v); g.disconnect(); };
  },
  /** La pista que se está mirando sigue pasando, muda, por sus efectos: así el espectro del ecualizador se mueve. */
  espiar(a, b, nuevo) { const id = this.mano ? null : this.op.espia?.(), ch = id && this.pis.get(id); if (this.tibio) this.callarVivo(this.tiempo(a)); if (this.esp && this.esp != id) this.callarVivo(this.tiempo(a)); if (!ch || ch.p.tipo == 'grupo' || ch.p.tipo == 'envio') return; const n = nuevo || this.esp != id; this.esp = id; this.pistaTramo(ch, a, b, n, new Map()); this.curvas(ch, a, b, n); },
  /** Vuelve al motor en vivo ya mismo: se movió una perilla o se editó algo que está sonando. */
  aVivo() { if (!this.sonando || this.viv !== false) return; const t = this.ctx.currentTime + .03, a = Math.max(this.b0, this.pulsoDe(t)); this.callarVivo(t); for (const v of this.voces) if (v.mez) v.parar(t); this.viv = true; this.oirVivo(1, t + this.retardo()); if (a < this.hasta) this.enVivo(a, this.hasta, true); },
  /** Tocar el teclado encima de la mezcla lista. */
  tocarEncima() { if (this.viv !== false) return; if (!this.mano) { this.callarVivo(this.ctx.currentTime); this.mano = 1; this.oirVivo(1); } this.manoT = this.ctx.currentTime + 6; },
  soltarMano() { if (this.mano && this.ctx.currentTime > this.manoT && ![...this.voces].some(v => v.dedo)) { this.mano = 0; if (this.viv === false && this.sonando) this.oirVivo(0); } }
});
