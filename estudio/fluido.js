/* Reproducción fluida. Cada pista se va grabando sola en segundo plano, de a 4 compases y ya con sus efectos (lo que Ableton llama "congelar", pero automático).
   Al escuchar suena esa grabación y casi no se usa procesador. Volumen, paneo, mudo, solo, envíos, grupos y máster siguen en vivo.
   Cada tramo lleva una huella de lo que lo afecta: si cambiás un efecto, una nota o un sonido, solo esa pista vuelve al motor en vivo y se graba de nuevo. */
const TR = 16, CRZ = 441;
const huella = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length.toString(36); };
const r4 = x => Math.round(x * 1e4) / 1e4;
/* Los tramos grabados van al disco del navegador (en memoria queda solo lo que está cerca del cursor): ocupan poca memoria y al volver a abrir el tema ya están.
   Es otra base, aparte de la de los temas: si se borra no se pierde nada, se graban de nuevo. */
const Disco = {
  K: new Map(), db: null, TOPE: 2.5e9,
  abrir() { return this.ab ||= new Promise(r => { try { const q = indexedDB.open('sonico-tramos', 1); q.onupgradeneeded = () => { q.result.createObjectStore('t'); q.result.createObjectStore('m'); }; q.onsuccess = () => { const d = this.db = q.result, x = d.transaction('m'), s = x.objectStore('m'), a = s.getAllKeys(), b = s.getAll(); x.oncomplete = () => { a.result.forEach((k, i) => this.K.set(k, b.result[i])); this.limpiar(); r(true); }; x.onerror = () => r(false); }; q.onerror = () => r(false); setTimeout(() => r(false), 4000); } catch { r(false); } }); },
  guardar(L) { return new Promise(r => { if (!this.db) return r(false); try { const x = this.db.transaction(['t', 'm'], 'readwrite'), h = Date.now(); for (const [k, e] of L) { x.objectStore('t').put(e, k); x.objectStore('m').put([e.b, h], k); } x.oncomplete = () => { for (const [k, e] of L) this.K.set(k, [e.b, h]); r(true); }; x.onerror = x.onabort = () => { this.db = null; this.K.clear(); r(false); }; } catch { r(false); } }); },
  leer(L) { return new Promise(r => { try { const x = this.db.transaction('t'), Q = L.map(k => x.objectStore('t').get(k)); x.oncomplete = () => r(Q.map(q => q.result)); x.onerror = () => r([]); } catch { r([]); } }); },
  /** Borra lo más viejo cuando se pasa del tope. */
  limpiar() { let t = 0; for (const [b] of this.K.values()) t += b; if (t < this.TOPE) return; const V = new Set([...Fluido.K.values()].flat()), B = []; for (const [k, [b]] of [...this.K].sort((x, y) => x[1][1] - y[1][1])) { if (t < this.TOPE * .6) break; if (V.has(k)) continue; t -= b; B.push(k); this.K.delete(k); } const x = this.db.transaction(['t', 'm'], 'readwrite'); for (const k of B) { x.objectStore('t').delete(k); x.objectStore('m').delete(k); } }
};
const Fluido = {
  L: new Map(), K: new Map(), van: new Set(), sucias: new Set(), mal: new Set(), peso: 0, on: true, tope: 160e6, pide: new Set(),
  tiene(k) { return this.L.has(k) || Disco.K.has(k); },
  sirve: p => p.tipo != 'grupo' && p.tipo != 'envio' && p.tipo != 'maestro',
  clavesDe(p, P) {
    const fx = (p.fx || []).map(({ min, ...f }) => f), H = huella(JSON.stringify([2, P.bpm, p.inst, fx])), largos = fx.some(f => Object.values(f.p).some(v => +v > TR)), n = Math.ceil((finTema() + TR) / TR);
    const cl = (q, solo) => (q?.clips || []).map(c => { const { id, n, ini, color, ...r } = c, u = c.audio && P.audios[c.audio]; return [ini, ini + c.dur, (solo ? 'g' : 'c') + JSON.stringify(r) + (u ? JSON.stringify([u.bpm, u.cero, u.marcas?.[0]]) : '')]; });
    const C = cl(p); for (const f of fx) if (f.tipo == 'bombeo' && f.on && f.p.fuente != 'pulso') C.push(...cl(P.pistas.find(q => q.id == f.p.fuente), 1)); const U = Object.entries(p.auto || {}).filter(([k, c]) => k.includes('.') && c.length);
    return Array.from({ length: n }, (_, i) => { const o = i * TR, a = o - TR, b = o + TR + .1; return huella(p.id + H + (i ? '' : 'i') + (largos ? i % 4 : '') + C.filter(c => c[0] < b && c[1] > a).map(c => r4(c[0] - o) + c[2]).join() + U.map(([k, c]) => { let x = c.findIndex(q => q[0] >= a), y = c.findIndex(q => q[0] > b); if (x < 0) return k + JSON.stringify(c.at(-1).slice(1)); if (y == 0) return k + JSON.stringify(c[0].slice(1)); x = Math.max(0, x - 1); y = y < 0 ? c.length : y + 1; const z = c.slice(x, y); return k + (z.every(q => q[1] == z[0][1]) ? JSON.stringify(z[0].slice(1)) : JSON.stringify(z.map(q => [r4(q[0] - o), ...q.slice(1)]))); }).join()); });
  },
  /** Trae del disco lo que viene y suelta de la memoria lo que quedó lejos. */
  ventana() {
    const act = Math.floor(pulsoAhora() / TR), I = [0, 1, 2, 3, 4, 5].map(i => act + i); if (P.bucle.on) { const a = Math.floor(P.bucle.a / TR); I.push(a, a + 1); } const F = []; for (const i of I) for (const K of this.K.values()) { const k = K[i]; if (k && !this.L.has(k) && !this.pide.has(k) && Disco.K.has(k)) { F.push(k); this.pide.add(k); } }
    if (F.length) for (let i = 0; i < F.length; i += 12) { const g = F.slice(i, i + 12); Disco.leer(g).then(E => g.forEach((k, j) => { this.pide.delete(k); if (E[j] && !this.L.has(k)) { this.L.set(k, E[j]); this.peso += E[j].b; } else if (!E[j]) Disco.K.delete(k); })); }
    if (this.peso > this.tope) { const V = new Set(I.flatMap(i => [...this.K.values()].map(K => K[i]))); for (const [k, e] of this.L) { if (this.peso < this.tope * .7) break; if (!V.has(k) && (Disco.K.has(k) || !Disco.db)) { this.peso -= e.b; this.L.delete(k); } } }
  },
  dar(id, k) { return this.on && !this.sucias.has(id) ? this.L.get(this.K.get(id)?.[k]) : undefined; },
  /** Algo cambió: huellas nuevas. Va antes de poner al día el motor. */
  cambio() { this.K = new Map(P.pistas.filter(this.sirve).map(p => [p.id, this.clavesDe(p, P)])); this.sucias.clear(); this.mal.clear(); this.pinta(); this.ventana(); clearTimeout(this.r); this.r = setTimeout(() => Disco.abrir().then(() => { this.pinta(); this.ventana(); this.seguir(); }), M?.sonando ? 250 : 700); },
  /** Y esto después: lo que está sonando y ya no corresponde vuelve al motor en vivo. */
  revisar() { if (!M?.sonando) return; const X = new Set(); for (const v of M.voces) if (v.mez && this.K.get(v.ch.p.id)?.[v.k] !== v.clave) X.add(v.ch); for (const ch of X) M.repasar(ch); },
  tocada(id) { if (this.sucias.has(id)) return; this.sucias.add(id); const ch = M?.pis.get(id); if (ch?.frio && M.sonando) M.repasar(ch); },
  olvidar(id) { for (const p of P.pistas) if (p.clips?.some(c => c.audio == id) || p.inst?.audio == id) for (const k of this.K.get(p.id) || []) this.sacar(k); },
  sacar(k) { Disco.K.delete(k); const e = this.L.get(k); if (e) { this.peso -= e.b; this.L.delete(k); } },
  pinta() { const e = $('flu'); if (!e) return; const T = new Set([...this.K.values()].flat()); let l = 0; for (const k of T) if (this.tiene(k) || this.mal.has(k)) l++; e.textContent = !T.size ? '' : l == T.size || this.lleno ? 'Fluida ✓' : `Fluida ${Math.floor(100 * l / T.size)}%`; },
  /** Lo que le costaría a la compu tocar en vivo, en ese tramo, las pistas que todavía no están grabadas. */
  falta(b) { const k = Math.floor(b / TR + 1e-9), a = k * TR, S = P.pistas.some(p => p.solo), R = P.pistas.filter(p => { const c = this.K.get(p.id)?.[k]; return c && !this.L.has(c) && !this.mal.has(c) && !p.mudo && (p.clips || []).some(c => !c.mudo && c.ini < a + TR && c.ini + c.dur > a); }); return [R.length, R.reduce((s, p) => s + this.costo(p), 0)]; },
  pesa(b) { return this.on && this.falta(b)[1] >= (this.fragil ? 12 : 40); },
  /** Antes de arrancar un tema pesado graba el tramo donde está el cursor, así no se corta. Si apretás de nuevo, arranca igual. */
  async preparar(b) {
    if (!this.on || !this.K.size) return true; clearTimeout(this.r); await Disco.abrir(); this.ventana(); await new Promise(r => setTimeout(r, this.pide.size ? 120 : 0)); const [n0] = this.falta(b); if (!this.pesa(b)) { this.seguir(); return true; }
    const yo = this.espera = {}, t = performance.now(), cu = cursor; this.apuro = true; this.seguir(); try { while (this.espera === yo) { const [n] = this.falta(b); $('estado').textContent = `Preparando el sonido: ${n0 - Math.min(n, n0)} de ${n0}`; if (!n || performance.now() - t > 25000) return true; await new Promise(r => setTimeout(r, 80)); this.ventana(); this.seguir(); } return false; } finally { this.apuro = false; if (this.espera === yo) this.espera = null; $('estado').textContent = ''; }
  },
  costo: p => (p.inst?.tipo == 'sinte' ? 4 + +(p.inst.p.voces || 1) : p.inst ? 3 : 1) + (p.fx || []).reduce((s, f) => s + (f.on ? ({ saturacion: 3, calidez: 3, reverb: 3, espacio: 4, compresor: 2, coro: 2 })[f.tipo] || .5 : 0), 0),
  seguir() {
    if (!this.on || this.pausa || !P || document.hidden && !M?.sonando) return; const nu = navigator.hardwareConcurrency || 2, max = (nu >= 6 ? 3 : nu >= 4 ? 2 : 1) + (this.apuro && nu >= 4 ? 1 : 0), act = Math.floor(pulsoAhora() / TR), oc = new Set([...this.van].flatMap(v => v.K));
    while (this.van.size < max) {
      let mej, pu = 1e9; for (const p of P.pistas) { const K = this.K.get(p.id); if (!K || this.sucias.has(p.id)) continue; const c = this.costo(p); for (let i = 0; i < K.length; i++) { if (this.tiene(K[i]) || oc.has(K[i]) || this.mal.has(K[i])) continue; const d = i >= act ? i - act : 500 + i, x = d * 100 - c; if (x < pu) { pu = x; mej = [p, i, K]; } } }
      if (!mej) return; const [p, i0, T] = mej, K = []; for (let i = i0; i < T.length && K.length < (this.apuro ? 2 : 4) && !this.tiene(T[i]) && !oc.has(T[i]) && !this.mal.has(T[i]); i++) { K.push(T[i]); oc.add(T[i]); if (i < act && i + 1 >= act) break; }
      this.lleno = !Disco.db && this.peso > this.tope * 1.8; if (this.lleno) return;
      const v = { K }; this.van.add(v); this.grabar(p.id, i0, K).catch(e => { console.warn('fluido', p.n, e); for (const k of K) this.mal.add(k); }).finally(() => { this.van.delete(v); this.pinta(); this.seguir(); });
    }
  },
  /** Graba K.length tramos seguidos de una pista, arrancando 4 compases antes para que los ecos ya estén sonando. */
  async grabar(id, i0, K) {
    const Q = JSON.parse(JSON.stringify({ ...P, pistas: P.pistas.filter(p => p.id == id || pistaDe(id)?.fx.some(f => f.tipo == 'bombeo' && f.p.fuente == p.id)) })), p = Q.pistas.find(q => q.id == id); if (!p) return; if (this.clavesDe(p, { ...P, pistas: [...Q.pistas, ...P.pistas] })[i0] !== K[0]) throw Error('a medio cambiar');
    for (const q of Q.pistas) { q.grupo = null; q.mudo = q.solo = false; } Q.maestro.fx = []; await Banco.preparar(Q); await medirLatencias(SR);
    const spb = 60 / Q.bpm, g = x => Math.round(x * spb * SR), a = i0 * TR, b = a + K.length * TR, pre = Math.min(a, TR), c = new OfflineAudioContext(4, g(b) - g(a - pre) + CRZ + 2048, SR), O = new Motor(c, Q, Banco, { offline: true, haces: true, callados: new Set(Q.pistas.filter(q => q.id != id).map(q => q.id)) }), ch = O.pis.get(id);
    O.fin.disconnect(); ch.prev.disconnect(); c.destination.channelInterpretation = 'discrete'; const me = N_(c, 'ChannelMerger', { a: [4] }); me.connect(c.destination); const pa = N_(c, 'StereoPanner'), e2 = N_(c, 'Gain', { channelCount: 2, channelCountMode: 'explicit' }); ch.prev.connect(e2); ch.prev.connect(pa); [e2, pa].forEach((n, j) => { const s = N_(c, 'ChannelSplitter', { a: [2] }); n.connect(s); s.connect(me, 0, j * 2); s.connect(me, 1, j * 2 + 1); });
    O.tocar(a - pre); const dur = c.length / SR, da = t => { const x = Math.min(b + .5, O.pulsoDe(t + 4.3)); if (x > O.hasta) O.tramo(x); }; da(0); for (let t = 4; t < dur - .05; t += 4) { const q = Math.ceil(t * SR / 128) * 128 / SR; c.suspend(q).then(() => { da(q); c.resume(); }); }
    const R = await c.startRendering(), X = [0, 1, 2, 3].map(q => R.getChannelData(q)), l = Math.round(ch.lat * SR);
    const N = []; K.forEach((k, j) => {
      if (this.L.has(k)) return; const s = g(a + j * TR) - g(a - pre) + l, n = Math.min(g(a + j * TR + TR) - g(a + j * TR) + CRZ, R.length - s); let m = 0, eM = 0, eS = 0, dif = 0; for (let i = s; i < s + n; i++) { const x = Math.abs(X[0][i]), y = Math.abs(X[1][i]); if (x > m) m = x; if (y > m) m = y; eM = Math.max(eM, Math.abs(X[2][i] - X[0][i] * Math.SQRT1_2)); eS = Math.max(eS, Math.abs(X[2][i] - X[0][i])); dif = Math.max(dif, Math.abs(X[0][i] - X[1][i])); }
      let e = { b: 200 }; if (m > 5e-5) { const mono = eM < m * .002 && dif < m * .002, cen = !mono && eS > m * .002, uno = dif < m * .0005, z = 32700 / m, F = (cen ? [2, 3] : [0, 1]).slice(0, uno ? 1 : 2); e = { b: n * 2 * F.length, z: 1 / z, mono, d: F.map(q => { const o = new Int16Array(n), x = X[q]; for (let i = 0; i < n; i++) o[i] = Math.round(x[s + i] * z); return o; }) }; } this.L.set(k, e); this.peso += e.b; N.push([k, e]);
    }); if (await Disco.guardar(N)) this.ventana();
  },
  buffer(e) { const b = new AudioBuffer({ numberOfChannels: e.mono ? 1 : 2, length: e.d[0].length, sampleRate: SR }); for (let q = 0; q < b.numberOfChannels; q++) { const o = b.getChannelData(q), x = e.d[q] || e.d[0], z = e.z; for (let i = 0; i < x.length; i++) o[i] = x[i] * z; } return b; }
};
document.addEventListener('visibilitychange', () => { if (!document.hidden) Fluido.seguir(); });
/* ---------- lo que el motor hace con los tramos grabados ---------- */
Object.assign(Motor.prototype, {
  /** Una pista de a hasta b: la grabación si está lista, el motor en vivo si no. */
  tramoPista(ch, a, b, nuevo, gol) {
    const id = ch.p.id; if (!this.op.fluido || !Fluido.sirve(ch.p)) return this.pistaTramo(ch, a, b, nuevo, gol); const G = [];
    for (let x = a; x < b - 1e-9;) { const k = Math.floor(x / TR + 1e-9), y = Math.min(b, (k + 1) * TR), e = this.ses[id] ? null : Fluido.dar(id, k), g = new Map(); if (e) { const entra = !ch.frio; if (entra) this.congelar(ch, x); if (entra || nuevo || x - k * TR < 1e-6) this.sonarListo(ch, k, x, e); this.pistaTramo(ch, x, y, nuevo, g, true); } else { const sale = ch.frio; if (sale) this.descongelar(ch, x); this.pistaTramo(ch, x, y, nuevo || sale, g); } G.push(...g.get(id) || []); nuevo = false; x = y; } gol.set(id, G);
  },
  congelar(ch, b) { const T = this.tiempo(b); for (const v of this.voces) if (v.ch == ch && !v.mez && !v.dedo) v.parar(T, .02); ch.frio = true; ch.cortaEn = T + (ch.p.fx.some(f => f.on && (f.tipo == 'eco' || f.tipo == 'reverb')) ? 8 : 1.5); if (!ch.mano) this.compuerta(ch, 0, T + ch.lat); },
  descongelar(ch, b) { const T = this.tiempo(b); for (const v of this.voces) if (v.ch == ch && v.mez && v.fin > T) v.parar(T); ch.frio = false; ch.recien = 1; this.compuerta(ch, 1, T + ch.lat); },
  compuerta(ch, si, t = 0) { const g = ch.paso.gain; t = Math.max(t, this.ctx.currentTime); g.cancelScheduledValues(t); g.setTargetAtTime(si, t, .004); if (si && ch.suelta) { ch.paso.connect(ch.prev); ch.suelta = false; } },
  sonarListo(ch, k, a, e) {
    if (!e.d) return; this.desvelar(ch); const c = this.ctx, sr = c.sampleRate, spb = 60 / this.P.bpm, g0 = Math.round((this.tiempo(0) + ch.lat) * sr), pos = Math.round(a * spb * sr) - Math.round(k * TR * spb * sr), T = (g0 + Math.round(a * spb * sr)) / sr, fin = T + (e.d[0].length - pos) / sr, m = CRZ / sr; if (fin - T < .02) return;
    const s = N_(c, 'BufferSource', { buffer: Fluido.buffer(e) }), g = N_(c, 'Gain', { gain: 0 }); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(1, T + m); g.gain.setValueAtTime(1, Math.max(T + m, fin - m)); g.gain.linearRampToValueAtTime(0, fin); cad(s, g, ch.prev); s.start(T, pos / sr);
    const v = { ch, mez: 1, aud: 1, k, clave: Fluido.K.get(ch.p.id)[k], t: T, fin, guia: s, ult: g, parar: q => { q = Math.max(q + ch.lat, T); if (q >= fin) return; g.gain.cancelScheduledValues(q); g.gain.setTargetAtTime(0, q, .004); try { s.stop(q + .03); } catch { } } }; this.voces.add(v); s.onended = () => { this.voces.delete(v); g.disconnect(); };
  },
  /** Tocar con las manos una pista que está sonando grabada: sus efectos vuelven a escucharse mientras dure. */
  mano(ch) { if (!this.op.fluido) return; if (!ch.frio) return; if (!this.sonando) { ch.frio = false; return this.compuerta(ch, 1); } if (!ch.mano) this.compuerta(ch, 1); ch.mano = this.ctx.currentTime + 8; },
  soltar(ch, t) { if (ch.mano && t > ch.mano && ![...this.voces].some(v => v.ch == ch && v.dedo)) { ch.mano = 0; if (ch.frio) this.compuerta(ch, 0); ch.cortaEn = t + 1; } if (ch.frio && !ch.mano && !ch.suelta && t > ch.cortaEn) { ch.paso.disconnect(); ch.suelta = true; } }
});
