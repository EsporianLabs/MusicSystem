/* Reproducción fluida. Cada pista se va grabando sola en segundo plano, de a 4 compases y ya con sus efectos (lo que Ableton llama "congelar", pero automático).
   Al escuchar suena esa grabación y casi no se usa procesador. Volumen, paneo, mudo, solo, envíos, grupos y máster siguen en vivo.
   Cada tramo lleva una huella de lo que lo afecta: si cambiás un efecto, una nota o un sonido, solo esa pista vuelve al motor en vivo y se graba de nuevo. */
const TR = 16, CRZ = 441;
const huella = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length.toString(36); };
const r4 = x => Math.round(x * 1e4) / 1e4;
/** Lo que una curva dice entre a y b, contado desde o: si se toca otra parte del tema, esto no cambia. */
/** La parte de la huella que pone la modulación: qué hace y en qué punto de la vuelta agarra al tramo. */
const huMod = (p, o, vale) => Object.entries(p.mod || {}).filter(([k, m]) => vale(k) && m.cant > 0).map(([k, m]) => k + JSON.stringify(m) + r4(m.f == 'azar' ? o : ((o % m.cada) + m.cada) % m.cada)).join();
const recorte = ([k, c], a, b, o) => { let x = c.findIndex(q => q[0] >= a), y = c.findIndex(q => q[0] > b); if (x < 0) return k + JSON.stringify(c.at(-1).slice(1)); if (y == 0) return k + JSON.stringify(c[0].slice(1)); x = Math.max(0, x - 1); y = y < 0 ? c.length : y + 1; const z = c.slice(x, y); return k + (z.every(q => q[1] == z[0][1]) ? JSON.stringify(z[0].slice(1)) : JSON.stringify(z.map(q => [r4(q[0] - o), ...q.slice(1)]))); };
/* Los tramos grabados van al disco del navegador (en memoria queda solo lo que está cerca del cursor): ocupan poca memoria y al volver a abrir el tema ya están.
   Es otra base, aparte de la de los temas: si se borra no se pierde nada, se graban de nuevo. */
const Disco = {
  K: new Map(), db: null, TOPE: 2.5e9,
  abrir() { return this.ab ||= new Promise(r => { try { const q = indexedDB.open('sonico-tramos', 1); q.onupgradeneeded = () => { q.result.createObjectStore('t'); q.result.createObjectStore('m'); }; q.onsuccess = () => { const d = this.db = q.result, x = d.transaction('m'), s = x.objectStore('m'), a = s.getAllKeys(), b = s.getAll(); x.oncomplete = () => { a.result.forEach((k, i) => this.K.set(k, b.result[i])); this.limpiar(); r(true); }; x.onerror = () => r(false); }; q.onerror = () => r(false); setTimeout(() => r(false), 4000); } catch { r(false); } }); },
  guardar(L) { return new Promise(r => { if (!this.db) return r(false); try { const x = this.db.transaction(['t', 'm'], 'readwrite'), h = Date.now(); for (const [k, e] of L) { x.objectStore('t').put(e, k); x.objectStore('m').put([e.b, h], k); } x.oncomplete = () => { for (const [k, e] of L) this.K.set(k, [e.b, h]); r(true); }; x.onerror = x.onabort = () => { this.db = null; this.K.clear(); r(false); }; } catch { r(false); } }); },
  leer(L) { return new Promise(r => { try { const x = this.db.transaction('t'), Q = L.map(k => x.objectStore('t').get(k)); x.oncomplete = () => r(Q.map(q => q.result)); x.onerror = () => r([]); } catch { r([]); } }); },
  /** Borra lo más viejo cuando se pasa del tope. */
  limpiar() { let t = 0; for (const [b] of this.K.values()) t += b; if (t < this.TOPE) return; const V = new Set([...Fluido.K.values(), Mezcla.K].flat()), B = []; for (const [k, [b]] of [...this.K].sort((x, y) => x[1][1] - y[1][1])) { if (t < this.TOPE * .6) break; if (V.has(k)) continue; t -= b; B.push(k); this.K.delete(k); } const x = this.db.transaction(['t', 'm'], 'readwrite'); for (const k of B) { x.objectStore('t').delete(k); x.objectStore('m').delete(k); } }
};
/** Qué pistas se escuchan: ni calladas, ni tapadas por un solo. Las otras no hacen esperar. */
const suenan = (X = P) => { const s = X.pistas.some(p => p.solo), G = new Map(X.pistas.map(p => [p.id, p])); return p => { let so = false, q = p; for (let i = 0; q && i < 9; i++, q = G.get(q.grupo)) { if (q.mudo) return false; so ||= q.solo; } return !s || so; }; };
/** Tramo sin nada que suene: no hace falta grabarlo. */
const NADA = 'nada';
const Fluido = {
  L: new Map([[NADA, { b: 0 }]]), K: new Map(), van: new Set(), sucias: new Set(), mal: new Set(), peso: 0, on: true, tope: 160e6, pide: new Set(),
  tiene(k) { return this.L.has(k) || Disco.K.has(k); },
  sirve: p => p.tipo != 'grupo' && p.tipo != 'envio' && p.tipo != 'maestro',
  clavesDe(p, P) {
    const fx = (p.fx || []).map(({ min, ...f }) => f), H = huella(JSON.stringify([Object.entries(p.auto || {}).some(([k, c]) => k.includes('.') && c.length) ? 3 : 2, P.bpm, p.inst, fx])), largos = fx.some(f => Object.values(f.p).some(v => +v > TR)), n = Math.ceil((finTema() + TR) / TR);
    const cl = (q, solo) => (q?.clips || []).map(c => { const { id, n, ini, color, ...r } = c, u = c.audio && P.audios[c.audio]; return [ini, ini + c.dur, (solo ? 'g' : 'c') + JSON.stringify(r) + (u ? JSON.stringify([u.bpm, u.cero, u.marcas?.[0]]) : '')]; });
    const C = cl(p), C0 = C.slice(); for (const f of fx) if (f.tipo == 'bombeo' && f.on && f.p.fuente != 'pulso') C.push(...cl(P.pistas.find(q => q.id == f.p.fuente), 1)); const U = Object.entries(p.auto || {}).filter(([k, c]) => k.includes('.') && c.length);
    return Array.from({ length: n }, (_, i) => { const o = i * TR, a = o - TR, b = o + TR + .1; if (!C0.some(c => c[0] < b && c[1] > a)) return NADA; return huella(p.id + H + (i ? '' : 'i') + (largos ? i % 4 : '') + C.filter(c => c[0] < b && c[1] > a).map(c => r4(c[0] - o) + c[2]).join() + U.map(u => recorte(u, a, b, o)).join() + huMod(p, o, k => k.includes('.'))); });
  },
  /** Trae del disco lo que viene y suelta de la memoria lo que quedó lejos. */
  ventana() {
    const act = Math.floor(pulsoAhora() / TR), I = (M?.liviana ? [0, 1] : [0, 1, 2, 3, 4, 5]).map(i => act + i); if (P.bucle.on) { const a = Math.floor(P.bucle.a / TR); I.push(a, a + 1); } const F = []; for (const i of I) for (const [id, K] of this.K) { const k = K[i]; if (pistaDe(id)?.mudo) continue; if (k && !this.L.has(k) && !this.pide.has(k) && Disco.K.has(k)) { F.push(k); this.pide.add(k); } }
    if (F.length) for (let i = 0; i < F.length; i += 12) { const g = F.slice(i, i + 12); Disco.leer(g).then(E => g.forEach((k, j) => { this.pide.delete(k); if (E[j] && !this.L.has(k)) { this.L.set(k, E[j]); this.peso += E[j].b; this.llego(k); } else if (!E[j]) Disco.K.delete(k); })); }
    if (this.peso > this.tope) { const V = new Set(I.flatMap(i => [...this.K.values()].map(K => K[i]))); for (const [k, e] of this.L) { if (this.peso < this.tope * .7) break; if (k != NADA && !V.has(k) && (Disco.K.has(k) || !Disco.db)) { this.peso -= e.b; this.L.delete(k); } } }
  },
  dar(id, k) { return this.on && !this.sucias.has(id) ? this.L.get(this.K.get(id)?.[k]) : undefined; },
  /** Algo cambió: huellas nuevas. Va antes de poner al día el motor. */
  cambio() { this.K = new Map(P.pistas.filter(this.sirve).map(p => [p.id, this.clavesDe(p, P)])); this.sucias.clear(); this.mal.clear(); Mezcla.cambio(); this.pinta(); this.ventana(); clearTimeout(this.r); this.r = setTimeout(() => Disco.abrir().then(() => { this.pinta(); this.ventana(); this.seguir(); Mezcla.cargar(); Mezcla.seguir(); }), M?.sonando ? 250 : 700); },
  /** Y esto después: lo que está sonando y ya no corresponde vuelve al motor en vivo. */
  revisar() { if (!M?.sonando) return; if (M.enMezcla()) return M.revisarMezcla(); const X = new Set(); for (const v of M.voces) if (v.mez && this.K.get(v.ch.p.id)?.[v.k] !== v.clave) X.add(v.ch); for (const ch of X) M.repasar(ch); },
  tocada(id) { if (this.sucias.has(id)) return; this.sucias.add(id); const ch = M?.pis.get(id); if (ch?.frio && M.sonando) M.repasar(ch); },
  /** Llegó un tramo que faltaba: si esa pista estaba esperando, entra. */
  llego(k) { if (!M?.sonando || M.liviana) return; const b = Math.floor(M.pulsoDe(M.ctx.currentTime) / TR); for (const ch of M.pis.values()) if (ch.espera && this.K.get(ch.p.id)?.[b] === k) { ch.espera = 0; M.repasar(ch); } },
  /** Qué pistas pueden calcularse en vivo en ese tramo. Si no entran todas, las que faltan esperan calladas: el tema nunca pierde el tempo. */
  vivas(k) { const c = this.cupo; if (c && c.k == k && c.t > performance.now() - 400) return c.S; let q = this.fragil ? 12 : 30; const S = new Set(), oye = suenan(); for (const p of P.pistas.filter(p => this.sirve(p) && oye(p)).sort((a, b) => (b.id == sel.pista) - (a.id == sel.pista) || this.costo(a) - this.costo(b))) { if (this.sucias.has(p.id) || this.mal.has(this.K.get(p.id)?.[k])) { S.add(p.id); continue; } if (this.L.has(this.K.get(p.id)?.[k]) || !p.clips.some(c => c.ini < k * TR + TR && c.ini + c.dur > k * TR)) continue; const c = this.costo(p); if (q >= c) { q -= c; S.add(p.id); } } this.cupo = { k, S, t: performance.now() }; return S; },
  olvidar(id) { for (const p of P.pistas) if (p.clips?.some(c => c.audio == id) || p.inst?.audio == id) for (const k of this.K.get(p.id) || []) this.sacar(k); },
  sacar(k) { if (k == NADA) return; Disco.K.delete(k); const e = this.L.get(k); if (e) { this.peso -= e.b; this.L.delete(k); } },
  pinta() { const e = $('flu'); if (!e) return; const T = new Set([...this.K.values()].flat()); let l = 0; for (const k of T) if (this.tiene(k) || this.mal.has(k)) l++; const m = Mezcla.K.filter(k => Mezcla.L.has(k)).length, n = Mezcla.K.length; e.textContent = !T.size ? '' : n && m == n ? 'Fluida ✓' : `Preparando de fondo ${Math.floor(100 * (l / T.size * .7 + (n ? m / n : 0) * .3))}%`; },
  /** Lo que le costaría a la compu tocar en vivo, en ese tramo, las pistas que todavía no están grabadas. */
  falta(b) { const k = Math.floor(b / TR + 1e-9), a = k * TR, oye = suenan(), R = P.pistas.filter(p => { if (!oye(p)) return false; const c = this.K.get(p.id)?.[k]; return c && !this.L.has(c) && !this.mal.has(c) && !p.mudo && (p.clips || []).some(c => !c.mudo && c.ini < a + TR && c.ini + c.dur > a); }); return [R.length, R.reduce((s, p) => s + this.costo(p), 0)]; },
  pesa(b) { return this.on && this.falta(b)[1] >= (this.fragil ? 12 : 40); },
  /** Antes de arrancar un tema pesado graba el tramo donde está el cursor, así no se corta. Si apretás de nuevo, arranca igual. */
  async preparar(b) {
    if (!this.on || !this.K.size) return true; clearTimeout(this.r); if (Mezcla.lista(b)) { this.seguir(); return true; } await Disco.abrir(); Mezcla.cargar(); this.ventana(); await new Promise(r => setTimeout(r, this.pide.size ? 120 : 0)); const [n0] = this.falta(b); if (Mezcla.cargando) await Mezcla.cargando; if (Mezcla.lista(b) || !this.pesa(b)) { this.seguir(); return true; }
    const yo = this.espera = {}, t = performance.now(), cu = cursor; this.apuro = true; this.seguir(); try { while (this.espera === yo) { const [n, cu_] = this.falta(b); $('estado').textContent = `Preparando el sonido: ${n0 - Math.min(n, n0)} de ${n0}`; if (!n || cu_ <= (this.fragil ? 10 : 24) || performance.now() - t > 9000) return true; await new Promise(r => setTimeout(r, 80)); this.ventana(); this.seguir(); } return false; } finally { this.apuro = false; if (this.espera === yo) this.espera = null; $('estado').textContent = ''; }
  },
  /** Con núcleos de sobra sigue preparando aunque la ventana esté tapada. */
  potente: () => (navigator.hardwareConcurrency || 2) >= 8,
  costo: p => (p.inst?.tipo == 'sinte' ? 4 + +(p.inst.p.voces || 1) : p.inst ? 3 : 1) + (p.fx || []).reduce((s, f) => s + (f.on ? ({ saturacion: 3, calidez: 3, reverb: 3, espacio: 4, compresor: 2, coro: 2 })[f.tipo] || .5 : 0), 0),
  seguir() {
    if (!this.on || this.pausa || !P || document.hidden && !M?.sonando && !this.potente()) return; const nu = navigator.hardwareConcurrency || 2, max = (document.hidden ? 2 : M?.sonando && !this.apuro ? this.fragil || nu < 8 ? 2 : nu >= 12 ? 4 : 3 : nu >= 6 ? Math.min(7, Math.floor(nu / 2)) : nu >= 4 ? 2 : 1) + (this.apuro ? nu >= 12 ? 4 : nu >= 4 ? 1 : 0 : 0) - (Mezcla.van && nu >= 4 && !this.apuro ? 1 : 0), act = Math.floor(pulsoAhora() / TR), oc = new Set([...this.van].flatMap(v => v.K));
    while (this.van.size < max) {
      let mej, pu = 1e9; const oye = suenan(); for (const p of P.pistas) { const K = this.K.get(p.id); if (!K || this.sucias.has(p.id)) continue; const c = this.costo(p); for (let i = 0; i < K.length; i++) { if (this.tiene(K[i]) || oc.has(K[i]) || this.mal.has(K[i])) continue; const d = i >= act ? i - act : i == act - 1 ? .5 : 500 + i, x = d * 100 - c + (oye(p) ? 0 : 1e6); if (x < pu) { pu = x; mej = [p, i, K]; } } }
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
    }); N.forEach(([k]) => this.llego(k)); if (await Disco.guardar(N)) this.ventana(); Mezcla.seguir();
  },
  buffer(e) { const b = new AudioBuffer({ numberOfChannels: e.mono ? 1 : 2, length: e.d[0].length, sampleRate: SR }); for (let q = 0; q < b.numberOfChannels; q++) { const o = b.getChannelData(q), x = e.d[q] || e.d[0], z = e.z; for (let i = 0; i < x.length; i++) o[i] = x[i] * z; } return b; }
};
document.addEventListener('visibilitychange', () => { if (!document.hidden) { Fluido.seguir(); Mezcla.seguir(); } });
/* ---------- la mezcla entera, lista ----------
   Segundo paso: con las pistas ya grabadas se graba también la suma, de a 4 compases y con el máster. Escuchar el tema es entonces una sola grabación, como un MP3:
   no lee del disco, no suma pistas y aguanta aunque la compu esté ocupada en otra cosa. Al mover algo se vuelve a las pistas, y la mezcla se rehace sola. */
const Mezcla = {
  K: [], L: new Map(), van: 0, enCurso: new Set(), sucia: false, mal: new Set(),
  claves() {
    const S = P.pistas.filter(Fluido.sirve), otras = [...P.pistas.filter(p => !Fluido.sirve(p)), P.maestro], fx = p => (p.fx || []).map(({ min, ...f }) => f), H = huella(JSON.stringify([3, P.bpm, SR, P.pistas.map(p => [p.id, p.vol, p.pan, p.mudo, p.solo, p.envA, p.envB, p.grupo, p.tipo]), otras.map(p => [p.vol, fx(p)])])), n = S.length ? Fluido.K.get(S[0].id)?.length || 0 : 0;
    const U = [...S.map(p => [p.id, Object.entries(p.auto || {}).filter(([k, c]) => !k.includes('.') && c.length)]), ...otras.map(p => [p.id, Object.entries(p.auto || {}).filter(([, c]) => c.length)])];
    return Array.from({ length: n }, (_, i) => { const o = i * TR; return 'z' + huella(H + i + S.map(p => p.mudo ? '' : Fluido.K.get(p.id)[i] + (i ? Fluido.K.get(p.id)[i - 1] : '')).join() + U.map(([id, L]) => id + L.map(u => recorte(u, o - TR, o + TR + .1, o)).join()).join() + S.map(p => huMod(p, o, k => !k.includes('.'))).join() + otras.map(p => huMod(p, o, () => 1)).join()); });
  },
  cambio() { this.tCambio = performance.now(); this.K = this.claves(); this.sucia = false; this.mal.clear(); const V = new Set(this.K); for (const k of this.L.keys()) if (!V.has(k) && this.L.size > this.K.length + 40) this.L.delete(k); },
  dar(k) { return Fluido.on && !this.sucia && !Fluido.sucias.size ? this.L.get(this.K[k]) : undefined; },
  lista(b) { const k = Math.floor(b / TR + 1e-9); return !!this.dar(k); },
  cuantas() { const a = Math.floor(pulsoAhora() / TR); let n = 0; while (n < 99 && this.L.has(this.K[a + n])) n++; return n; },
  /** Todo el tema en memoria (unos 10 MB por minuto): sonando no se toca el disco. */
  cargar() { const a = Math.floor(pulsoAhora() / TR), F = this.K.map((k, i) => [k, i >= a ? i - a : 500 + i]).filter(([k]) => !this.L.has(k) && Disco.K.has(k)).sort((x, y) => x[1] - y[1]).map(x => x[0]); if (!F.length) return; const lee = g => Disco.leer(g).then(E => g.forEach((k, j) => { if (E[j]) this.L.set(k, E[j]); else Disco.K.delete(k); })); this.cargando = lee(F.slice(0, 2)); this.cargando.then(async () => { this.cargando = null; for (let i = 2; i < F.length; i += 6) await lee(F.slice(i, i + 6)); Fluido.pinta(); }); },
  seguir() {
    const nu = navigator.hardwareConcurrency || 2, tope = document.hidden || nu < 8 ? 1 : nu < 12 || M?.sonando ? 2 : 4; if (!Fluido.on || Fluido.pausa || !P || Fluido.apuro || this.van >= tope || this.sucia || Fluido.sucias.size || document.hidden && !M?.sonando && !Fluido.potente()) return; const act = Math.floor(pulsoAhora() / TR), oye = suenan(), S = P.pistas.filter(p => Fluido.sirve(p) && oye(p)), hay = i => i < 0 || S.every(p => { const k = Fluido.K.get(p.id)?.[i]; return Fluido.tiene(k) || Fluido.mal.has(k); }), falta = i => i < this.K.length && !this.L.has(this.K[i]) && !Disco.K.has(this.K[i]) && !this.mal.has(this.K[i]) && !this.enCurso.has(this.K[i]) && hay(i) && hay(i - 1);
    let mej = -1, pu = 1e9; for (let i = 0; i < this.K.length; i++) if (falta(i)) { const x = i >= act ? i - act : 500 + i; if (x < pu) { pu = x; mej = i; } } if (mej < 0) return;
    const K = []; for (let i = mej; K.length < (this.L.has(this.K[act]) ? 3 : 1) && falta(i); i++) K.push(this.K[i]); this.van++; K.forEach(k => this.enCurso.add(k)); this.grabar(mej, K).catch(e => { console.warn('mezcla', e); for (const k of K) this.mal.add(k); }).finally(() => { this.van--; K.forEach(k => this.enCurso.delete(k)); Fluido.pinta(); this.seguir(); }); this.seguir();
  },
  async grabar(i0, K) {
    const Q = JSON.parse(JSON.stringify(P)), spb = 60 / Q.bpm, a = i0 * TR, b = a + K.length * TR, pre = Math.min(a, TR), g = x => Math.round(x * spb * SR), T = new Map(), oye = suenan(Q), S = Q.pistas.filter(p => Fluido.sirve(p) && oye(p)), F = [], D = new Map(Fluido.K);
    for (const p of S) for (let i = i0 - (pre ? 1 : 0); i < i0 + K.length; i++) { const k = Fluido.K.get(p.id)?.[i]; if (!k) continue; const e = Fluido.L.get(k); e ? T.set(k, e) : Disco.K.has(k) && F.push(k); } for (let i = 0; i < F.length; i += 12) { const G = F.slice(i, i + 12); (await Disco.leer(G)).forEach((e, j) => { if (e) T.set(G[j], e); }); }
    /* pista con todos sus tramos: ya trae los efectos adentro, no hace falta armarlos */ for (const p of S) { let si = 1; for (let i = i0 - (pre ? 1 : 0); i < i0 + K.length; i++) if (!T.has(D.get(p.id)?.[i])) si = 0; if (!si) continue; p.fx = []; p.audios = 1; for (const k in p.auto || {}) if (k.includes('.')) delete p.auto[k]; for (const k in p.mod || {}) if (k.includes('.')) delete p.mod[k]; }
    const enVivo = { ...Q, pistas: Q.pistas.filter(p => !p.audios && (oye(p) || !Fluido.sirve(p))) }; await Banco.preparar(enVivo); await medirLatencias(SR); if (this.K[i0] !== K[0]) return; const c = new OfflineAudioContext(2, g(b) - g(a - pre) + CRZ + 4096 + Math.round(.3 * SR), SR), O = new Motor(c, Q, Banco, { offline: true, haces: true, fluido: true, tramos: T, claves: D }); O.tocar(a - pre); const dur = c.length / SR, da = t => { const x = Math.min(b + .5, O.pulsoDe(t + 4.3)); if (x > O.hasta) O.tramo(x); }; da(0);
    for (let t = 4; t < dur - .05; t += 4) { const q = Math.ceil(t * SR / 128) * 128 / SR; c.suspend(q).then(() => { da(q); c.resume(); }); } const R = await c.startRendering(), X = [R.getChannelData(0), R.getChannelData(1)], l = Math.round((O.atraso + (O.maestro.lat || 0)) * SR), N = [];
    for (let j = 0; j < K.length; j++) { const s = g(a + j * TR) - g(a - pre) + l, n = Math.min(g(a + j * TR + TR) - g(a + j * TR) + CRZ, R.length - s); let m = 1e-6; for (const x of X) for (let i = s; i < s + n; i++) { const y = Math.abs(x[i]); if (y > m) m = y; } const z = 32700 / m, e = { b: n * 4, z: 1 / z, d: X.map(x => { const o = new Int16Array(n); for (let i = 0; i < n; i++) o[i] = Math.round(x[s + i] * z); return o; }), n: this.niveles(Q, S, D, T, i0 + j) }; this.L.set(K[j], e); N.push([K[j], e]); if (j < K.length - 1) await new Promise(r => setTimeout(r)); }
    Disco.guardar(N); M?.tic();
  },
  /** El volumen de cada pista de a 1/8 de pulso, para que los medidores se muevan igual que en vivo. */
  niveles(Q, S, D, T, i) { const N = 128, R = {}, solo = Q.pistas.some(p => p.solo), sube = (id, v) => { const o = R[id] ||= new Uint8Array(N); for (let j = 0; j < N; j++) if (v[j] > o[j]) o[j] = v[j]; }; for (const p of S) { const e = T.get(D.get(p.id)?.[i]); if (!e?.d || solo && !p.solo && !Q.pistas.some(g => g.id == p.grupo && g.solo)) continue; const x = e.d[0], y = e.d[1] || x, w = x.length / N, v = new Uint8Array(N), A = autoDe(p).vol; for (let j = 0; j < N; j++) { let m = 0; for (let q = Math.floor(j * w); q < (j + 1) * w && q < x.length; q += 3) m = Math.max(m, Math.abs(x[q]), Math.abs(y[q])); const g = fader(A?.length ? valorEn(A, i * TR + j / 8) : p.vol); v[j] = Math.min(255, Math.sqrt(m * e.z * g) * 200); } sube(p.id, v); for (let g = p; g?.grupo;) { sube(g.grupo, v); g = Q.pistas.find(q => q.id == g.grupo); } } return R; },
  nivel(id) { const b = M.pulso, k = Math.floor(b / TR), v = this.L.get(this.K[k])?.n?.[id]?.[Math.min(127, Math.floor((b - k * TR) * 8))] || 0; return (v / 200) ** 2; }
};
/* ---------- lo que el motor hace con los tramos grabados ---------- */
Object.assign(Motor.prototype, {
  /** Una pista de a hasta b: la grabación si está lista, el motor en vivo si no. */
  tramoPista(ch, a, b, nuevo, gol) {
    const id = ch.p.id; if (!this.op.fluido || !Fluido.sirve(ch.p)) return this.pistaTramo(ch, a, b, nuevo, gol); const G = [];
    for (let x = a; x < b - 1e-9;) { const k = Math.floor(x / TR + 1e-9), y = Math.min(b, (k + 1) * TR), e = this.ses[id] ? null : this.op.tramos ? this.op.tramos.get(this.op.claves.get(id)?.[k]) : Fluido.dar(id, k), g = new Map(); if (!e && this.op.tramos && ch.p.audios) { x = y; nuevo = false; continue; } if (e) { const entra = !ch.frio; if (entra) this.congelar(ch, x); if (entra || nuevo || x - k * TR < 1e-6) this.sonarListo(ch, k, x, e); this.pistaTramo(ch, x, y, nuevo, g, true); } else if (!this.op.offline && !this.ses[id] && !Fluido.vivas(k).has(id) && ch.p.clips.some(c => c.ini < y && c.ini + c.dur > x)) { if (!ch.frio) this.congelar(ch, x); ch.espera = 1; this.pistaTramo(ch, x, y, nuevo, g, true); } else { ch.espera = 0; const sale = ch.frio; if (sale) this.descongelar(ch, x); this.pistaTramo(ch, x, y, nuevo || sale, g); } G.push(...g.get(id) || []); nuevo = false; x = y; } gol.set(id, G);
  },
  congelar(ch, b) { const T = this.tiempo(b); for (const v of this.voces) if (v.ch == ch && !v.mez && !v.dedo) v.parar(T, .02); ch.frio = true; ch.cortaEn = T + (ch.p.fx.some(f => f.on && (f.tipo == 'eco' || f.tipo == 'reverb')) ? 8 : 1.5); if (!ch.mano) this.compuerta(ch, 0, T + ch.lat); },
  descongelar(ch, b) { const T = this.tiempo(b); for (const v of this.voces) if (v.ch == ch && v.mez && v.fin > T) v.parar(T); ch.frio = false; ch.recien = 1; this.compuerta(ch, 1, T + ch.lat); },
  compuerta(ch, si, t = 0) { const g = ch.paso.gain; t = Math.max(t, this.ctx.currentTime); g.cancelScheduledValues(t); g.setTargetAtTime(si, t, .004); if (si && ch.suelta) { ch.paso.connect(ch.prev); ch.suelta = false; } },
  /** Un tramo nunca suena dos veces a la vez: antes de lanzarlo se calla cualquier copia anterior. */
  unaSola(k, a, es) { if (this.op.offline) return; const T = this.tiempo(a); for (const v of this.voces) if (v.k === k && es(v) && v.hasta > T + .001) v.parar(T); },
  sonarListo(ch, k, a, e) {
    this.unaSola(k, a, v => v.mez && v.ch == ch);
    if (!e.d) return; this.desvelar(ch); const c = this.ctx, sr = c.sampleRate, spb = 60 / this.P.bpm, g0 = Math.round((this.tiempo(0) + ch.lat) * sr), pos = Math.round(a * spb * sr) - Math.round(k * TR * spb * sr), T = (g0 + Math.round(a * spb * sr)) / sr, fin = T + (e.d[0].length - pos) / sr, m = CRZ / sr; if (fin - T < .02) return;
    const s = N_(c, 'BufferSource', { buffer: Fluido.buffer(e) }), g = N_(c, 'Gain', { gain: 0 }); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(1, T + m); /* el último de la tanda no se apaga acá: ya se apaga al reproducir la mezcla */ if (!this.op.tramos || this.op.tramos.has(this.op.claves.get(ch.p.id)?.[k + 1])) { g.gain.setValueAtTime(1, Math.max(T + m, fin - m)); g.gain.linearRampToValueAtTime(0, fin); } cad(s, g, ch.prev); s.start(T, pos / sr);
    const v = { ch, mez: 1, aud: 1, k, clave: (this.op.claves || Fluido.K).get(ch.p.id)[k], t: T, fin, hasta: fin, guia: s, ult: g, parar: q => { q = Math.max(q + ch.lat, T); if (q >= v.hasta) return; v.hasta = q; g.gain.cancelScheduledValues(q); g.gain.setTargetAtTime(0, q, .004); try { s.stop(q + .03); } catch { } } }; this.voces.add(v); s.onended = () => { this.voces.delete(v); g.disconnect(); };
  },
  /** Tocar con las manos una pista que está sonando grabada: sus efectos vuelven a escucharse mientras dure. */
  mano(ch) { if (!this.op.fluido) return; if (!ch.frio) return; if (!this.sonando) { ch.frio = false; return this.compuerta(ch, 1); } if (!ch.mano) this.compuerta(ch, 1); ch.mano = this.ctx.currentTime + 8; },
  soltar(ch, t) { if (ch.mano && t > ch.mano && ![...this.voces].some(v => v.ch == ch && v.dedo)) { ch.mano = 0; if (ch.frio) this.compuerta(ch, 0); ch.cortaEn = t + 1; } if (ch.frio && !ch.mano && !ch.suelta && t > ch.cortaEn) { ch.paso.disconnect(); ch.suelta = true; } }
});
/* ---------- escuchar la mezcla lista, y volver a las pistas cuando hace falta ---------- */
{ const pr = Motor.prototype, pasar = pr.pasar, rutas = pr.rutas, repasar = pr.repasar, desvelar = pr.desvelar, dormir = pr.dormir, parar = pr.parar, lanzar = pr.lanzar, instrumento = pr.instrumento, enchufar = pr.enchufar, poner = pr.poner, tic = pr.tic, pr_tocar = pr.tocar;
Object.assign(pr, {
  /* al armar la mezcla, una pista ya grabada no necesita su instrumento ni un envío en cero */
  instrumento(ch) { if (ch.p.audios) { ch.inst = null; return; } instrumento.call(this, ch); },
  enchufar(ch) { enchufar.call(this, ch); if (this.op.tramos) for (const e of ['A', 'B']) if (!(ch.p['env' + e] > 0) && !ch.p.auto?.['env' + e]?.length && !ch.p.mod?.['env' + e]) ch.env[e].disconnect(); },
  pasar(a, b, nuevo) {
    if (!this.op.fluido || this.op.offline) return pasar.call(this, a, b, nuevo);
    for (let x = a; x < b - 1e-9;) { const k = Math.floor(x / TR + 1e-9), y = Math.min(b, (k + 1) * TR), e = this.sinMezcla || Object.keys(this.ses).length ? null : Mezcla.dar(k);
      if (e) { const entra = !this.liviana; if (entra) this.entrar(x); if (entra || nuevo || x - k * TR < 1e-6) this.sonarMezcla(k, x, e); if (this.metro) for (let c = Math.ceil(x - 1e-6); c < y - 1e-6; c++) this.golpeClic(this.tiempo(c), c % 4 == 0); nuevo = false; }
      else { if (this.liviana) { this.salir(x); nuevo = true; } pasar.call(this, x, y, nuevo); nuevo = false; } x = y; }
  },
  /** Desde el pulso b suena la mezcla: las pistas se apagan ahí y un momento después se desenchufan. */
  entrar(b) { const T = this.tiempo(b); for (const v of this.voces) if (!v.dedo && !v.mix) v.parar(T, .02); this.liviana = 1; this.duermeEn = T + .4; for (const ch of this.pis.values()) { ch.frio = false; ch.espera = 0; ch.mano = 0; } },
  /** Desde el pulso b vuelven las pistas. */
  salir(b) { const T = this.tiempo(b); for (const v of this.voces) if (v.mix && v.fin > T) v.parar(T); this.liviana = 0; this.duermeEn = 0; this.rutas(); for (const ch of this.pis.values()) { ch.frio = false; ch.recien = 1; this.compuerta(ch, 1); } },
  sonarMezcla(k, a, e) {
    this.unaSola(k, a, v => v.mix);
    const c = this.ctx, sr = c.sampleRate, spb = 60 / this.P.bpm, lat = this.atraso + (this.maestro.lat || 0), g0 = Math.round((this.tiempo(0) + lat) * sr), pos = Math.round(a * spb * sr) - Math.round(k * TR * spb * sr), T = (g0 + Math.round(a * spb * sr)) / sr, fin = T + (e.d[0].length - pos) / sr, m = CRZ / sr; if (fin - T < .02) return;
    const s = N_(c, 'BufferSource', { buffer: Fluido.buffer(e) }), g = N_(c, 'Gain', { gain: 0 }); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(1, T + m); g.gain.setValueAtTime(1, Math.max(T + m, fin - m)); g.gain.linearRampToValueAtTime(0, fin); cad(s, g, this.fin); s.start(T, pos / sr);
    const v = { ch: this.maestro, mix: 1, aud: 1, k, clave: Mezcla.K[k], t: T, fin, hasta: fin, guia: s, ult: g, parar: q => { q = Math.max(q + lat, T, c.currentTime); if (q >= v.hasta) return; v.hasta = q; g.gain.cancelScheduledValues(q); g.gain.setTargetAtTime(0, q, .005); try { s.stop(q + .04); } catch { } } }; this.voces.add(v); s.onended = () => { this.voces.delete(v); g.disconnect(); };
  },
  /** ¿Todavía se está escuchando la mezcla? Las pistas se programan un rato antes de que termine. */
  enMezcla() { if (this.liviana) return true; const t = this.ctx.currentTime + .02; for (const v of this.voces) if (v.mix && v.hasta > t && v.t < v.hasta) return true; return false; },
  /** Vuelve atrás lo que ya estaba programado y lo programa de nuevo desde ahora. */
  replanear() { const T = this.ctx.currentTime + .03, B = this.P.bucle; while (this.hist.length > 1 && this.hist.at(-1)[0] > T) { const [, b] = this.hist.pop(); this.corr -= B.b - B.a; this.t0 = this.hist.at(-1)[0]; this.b0 = this.hist.at(-1)[1]; } const b = Math.max(this.b0, this.pulsoDe(T)); const X = this.tiempo(b); for (const v of this.voces) if (!v.dedo) v.parar(X); this.liviana = 1; this.hasta = b; this.nuevo = true; this.tramo(this.pulsoDe(this.ctx.currentTime + this.aireYa())); },
  aireYa() { return this.liviana ? 1.6 : this.op.aire || .32; },
  /** Algo cambió mientras sonaba la mezcla. Sigue con la anterior hasta que las pistas estén en memoria (casi siempre, ya), y ahí cambia. */
  revisarMezcla(ya) {
    if (!this.enMezcla() || !this.sonando) return; const k = Math.floor(this.pulso / TR), bu = JSON.stringify(this.P.bucle), v = [...this.voces].filter(v => v.mix), vale = !Mezcla.sucia && !Fluido.sucias.size && v.every(x => x.clave === Mezcla.K[x.k]); if (vale && this.bu == bu && !ya) return; if (vale && !ya) { this.bu = bu; return this.replanear(); }
    if (!Mezcla.dar(k) && !ya && this.bpmZ == this.P.bpm) { const [n] = Fluido.falta(this.pulso); if (n) { this.esperaM ||= performance.now(); Fluido.ventana(); if (performance.now() - this.esperaM < 900) return; } } this.esperaM = 0; this.bu = bu; this.bpmZ = this.P.bpm; this.replanear();
  },
  rutas() { rutas.call(this); if (this.liviana && this.duermeEn < this.ctx.currentTime) this.apagar(); },
  apagar() { const V = new Set(), sube = ch => { for (let c = ch; c; c = this.pis.get(c.p.grupo)) V.add(c); V.add(this.pis.get('envA')); V.add(this.pis.get('envB')); }; for (const v of this.voces) if (!v.mix) sube(v.ch); for (const ch of this.pis.values()) if (ch.hasta > this.ctx.currentTime && !ch.duerme && ch.toca) sube(ch); for (const ch of this.pis.values()) if (!V.has(ch) && !ch.duerme) { ch.sal.disconnect(); ch.env.A.disconnect(); ch.env.B.disconnect(); if (ch.med) ch.mudo.disconnect(ch.med); ch.duerme = 1; ch.toca = 0; } },
  /** Tocar una nota con la mezcla sonando: se enchufan solo esa pista, su grupo y los envíos. */
  desvelar(ch) { if (this.liviana && ch.duerme) { ch.toca = 1; ch.hasta = this.ctx.currentTime + 16; for (let c = ch; c; c = this.pis.get(c.p.grupo)) if (c.duerme) { this.enchufar(c); c.recien = 1; } for (const e of ['envA', 'envB']) { const c = this.pis.get(e); if (c?.duerme) this.enchufar(c); } ch.hasta = this.ctx.currentTime + 16; return; } desvelar.call(this, ch); },
  dormir() { if (!this.liviana) return dormir.call(this); const t = this.ctx.currentTime; if (t < (this.ronda || 0)) return; this.ronda = t + .5; if (this.sonando) Fluido.ventana(); for (const v of this.voces) if (!v.mix) v.ch.hasta = Math.max(v.ch.hasta || 0, t + 16); if (t > this.duermeEn) this.apagar(); },
  tic() { if (this.esperaM) this.revisarMezcla(); if (this.liviana && this.sonando && !this.metro) { this.dormir(); const h = this.pulsoDe(this.ctx.currentTime + 1.6); if (h > this.hasta) this.tramo(h); return; } tic.call(this); if (this.sonando && !this.liviana && this.op.fluido && !this.op.offline && performance.now() > (this.prueba || 0)) { this.prueba = performance.now() + 300; if (!this.enMezcla() && Mezcla.lista(this.pulso) && Mezcla.lista(Math.min(this.hasta, this.pulso + 1)) && !Object.keys(this.ses).length && performance.now() - (Mezcla.tCambio || 0) > 600) { this.bu = JSON.stringify(this.P.bucle); this.bpmZ = this.P.bpm; this.aLiviana(); } } },
  /** Las pistas venían sonando y la mezcla ya está: se pasa a mitad de camino, con un cruce de 10 ms. */
  aLiviana() { const T = this.ctx.currentTime + .03, B = this.P.bucle; if (this.hist.at(-1)[0] > T) return; const b = Math.max(this.b0, this.pulsoDe(T)); if (b >= this.hasta || !Mezcla.lista(b)) return; this.hasta = b; this.nuevo = true; this.tramo(this.pulsoDe(this.ctx.currentTime + 1.6)); },
  repasar(ch) { if (this.enMezcla()) return this.liviana ? undefined : this.revisarMezcla(); repasar.call(this, ch); },
  parar(s) { const li = this.liviana; parar.call(this, s); if (li && !s) { this.liviana = 0; this.duermeEn = 0; this.rutas(); for (const ch of this.pis.values()) { ch.frio = false; this.compuerta(ch, 1); } } this.esperaM = 0; },
  tocar(b) { if (this.op.fluido && !this.op.offline) { this.bu = JSON.stringify(this.P.bucle); this.bpmZ = this.P.bpm; } return pr_tocar.call(this, b); },
  lanzar(id, c, q) { if (this.enMezcla() && this.sonando) { this.sinMezcla = 1; this.replanear(); this.sinMezcla = 0; } return lanzar.call(this, id, c, q); },
  poner(id, k, v) { if (this.op.fluido && !this.op.offline && this.sonando) { Mezcla.sucia = true; } poner.call(this, id, k, v); if (this.sonando && this.enMezcla()) this.revisarMezcla(); }
}); }
