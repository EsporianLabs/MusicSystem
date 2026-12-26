/* Banco de audio: librería, carpetas del usuario, guardado en el navegador, estirado y dibujo de ondas. */
const SR = 44100, uid = () => Math.random().toString(36).slice(2, 9);
const Obrero = (() => { let w, n = 0; const E = {}; const abrir = () => { w = new Worker('trabajador.js'); w.onmessage = ({ data: d }) => { if (d.avance != null) return Obrero.avance?.(d.avance); const f = E[d.id]; if (!f) return; delete E[d.id]; d.error ? f[1](Error(d.error)) : f[0](d.r); }; w.onerror = e => { for (const k in E) E[k][1](Error(e.message || 'No se pudo abrir el trabajador')), delete E[k]; }; }; return { pedir: (que, a = {}, tr = []) => new Promise((r, j) => { if (!w) abrir(); E[++n] = [r, j]; w.postMessage({ id: n, que, ...a }, tr); }) }; })();

/* ---------- guardado en el navegador (IndexedDB); si no se puede, queda en memoria ---------- */
const Caja = (() => {
  let db; const mem = { audios: new Map(), proyectos: new Map(), cosas: new Map() };
  const abrir = () => db ||= new Promise(r => { try { const q = indexedDB.open('sonico', 1); q.onupgradeneeded = () => { for (const t of ['audios', 'proyectos', 'cosas']) q.result.createObjectStore(t); }; q.onsuccess = () => r(q.result); q.onerror = () => r(null); setTimeout(() => r(null), 4000); } catch { r(null); } });
  const op = async (t, modo, f, alt) => { const d = await abrir(); if (!d) return alt(mem[t]); return new Promise((r, j) => { const x = d.transaction(t, modo), q = f(x.objectStore(t)); x.oncomplete = () => r(q.result); x.onabort = x.onerror = () => j(x.error || q.error); }); };
  return { leer: (t, k) => op(t, 'readonly', s => s.get(k), m => m.get(k)), guardar: (t, k, v) => op(t, 'readwrite', s => s.put(v, k), m => m.set(k, v)), borrar: (t, k) => op(t, 'readwrite', s => s.delete(k), m => m.delete(k)), claves: t => op(t, 'readonly', s => s.getAllKeys(), m => [...m.keys()]), dura: async () => !!(await abrir()) };
})();

/* ---------- ZIP sin comprimir: el audio ya viene comprimido o no comprime ---------- */
async function armarZip(L) { // [[nombre, Blob|ArrayBuffer|texto]]
  const te = new TextEncoder(), P = [], C = []; let o = 0;
  for (const [n, d] of L) { const b = d instanceof Blob ? d : new Blob([d]), u = await b.arrayBuffer(), crc = await Obrero.pedir('crc', { datos: u }, [u]), nm = te.encode(n), h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46)), z = b.size; h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x5a21, true); h.setUint32(14, crc, true); h.setUint32(18, z, true); h.setUint32(22, z, true); h.setUint16(26, nm.length, true); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint16(14, 0x5a21, true); c.setUint32(16, crc, true); c.setUint32(20, z, true); c.setUint32(24, z, true); c.setUint16(28, nm.length, true); c.setUint32(42, o, true); P.push(h.buffer, nm, b); C.push(c.buffer, nm); o += 30 + nm.length + z; }
  const t = C.reduce((a, x) => a + x.byteLength, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, L.length, true); e.setUint16(10, L.length, true); e.setUint32(12, t, true); e.setUint32(16, o, true); return new Blob([...P, ...C, e.buffer], { type: 'application/zip' });
}
async function leerZip(f) {
  const fin = Math.min(f.size, 65557), v = new DataView(await f.slice(f.size - fin).arrayBuffer()); let i = fin - 22; while (i >= 0 && v.getUint32(i, true) != 0x06054b50) i--; if (i < 0) throw Error('El archivo no es un proyecto válido'); const n = v.getUint16(i + 10, true), z = v.getUint32(i + 12, true), o = v.getUint32(i + 16, true), c = new DataView(await f.slice(o, o + z).arrayBuffer()), M = new Map(); let p = 0;
  for (let k = 0; k < n; k++) { const met = c.getUint16(p + 10, true), tam = c.getUint32(p + 20, true), nl = c.getUint16(p + 28, true), xl = c.getUint16(p + 30, true), cl = c.getUint16(p + 32, true), h = c.getUint32(p + 42, true), nom = new TextDecoder().decode(new Uint8Array(c.buffer, p + 46, nl)); M.set(nom, async () => { const q = new DataView(await f.slice(h, h + 30).arrayBuffer()), a = h + 30 + q.getUint16(26, true) + q.getUint16(28, true), b = f.slice(a, a + tam); return met ? new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : b; }); p += 46 + nl + xl + cl; }
  return M;
}

const Banco = {
  lib: { sonidos: [], instrumentos: [] }, porId: new Map(), usuario: [], bufs: new Map(), estir: new Map(), pic: new Map(), archivos: new Map(), pend: new Map(), alListo: null, dec: null,
  async abrir() {
    this.dec = new OfflineAudioContext(2, 1, SR); try { this.lib = await (await fetch('libreria/libreria.json')).json(); } catch { this.sinLib = true; }
    for (const s of this.lib.sonidos) this.porId.set(s.id, s); this.usuario = await Caja.leer('cosas', 'usuario').catch(() => 0) || []; for (const s of this.usuario) this.porId.set(s.id, s);
  },
  info(id) { return this.proy?.audios[id] || this.porId.get(id); },
  async blob(id) { const s = this.porId.get(id); if (s?.f) { const r = await fetch('libreria/' + s.f); if (!r.ok) throw Error('Falta ' + s.n); return r.blob(); } return this.archivos.get(id) || await Caja.leer('audios', id); },
  /** Saca un sonido de su tira. La tira se baja una vez y se suelta al rato: el navegador la guarda en su caché. */
  async deTira(f, ini, n, ch) { this.tiras ||= new Map(); let t = this.tiras.get(f); if (!t) { t = fetch('libreria/' + f).then(r => { if (!r.ok) throw Error('No se pudo bajar un sonido de la librería'); return r.arrayBuffer(); }); this.tiras.set(f, t); t.catch(() => this.tiras.delete(f)); setTimeout(() => this.tiras.delete(f), 12e4); } const d = await t, v = new DataView(d); let p = 12; while (v.getUint32(p) != 0x64617461) p += 8 + v.getUint32(p + 4, true); const x = new Int16Array(d, p + 8 + ini * ch * 2, n * ch), b = new AudioBuffer({ numberOfChannels: ch, length: n, sampleRate: SR }); for (let c = 0; c < ch; c++) { const o = b.getChannelData(c); for (let i = 0; i < n; i++) o[i] = x[i * ch + c] / 32768; } return b; },
  buffer(id) { return this.bufs.get(id); },
  async cargar(id) {
    if (this.bufs.has(id)) return this.bufs.get(id); if (this.pend.has(id)) return this.pend.get(id);
    const p = (async () => { const f = id.startsWith('libreria:') ? id.slice(9) : this.porId.get(id)?.f, q = f && this.lib.paq?.[f]; if (q) return this.deTira(...q); if (id.startsWith('libreria:')) { const r = await fetch('libreria/' + id.slice(9)); if (!r.ok) throw Error('Falta un sonido'); return this.dec.decodeAudioData(await r.arrayBuffer()); } const b = await this.blob(id); if (!b) throw Error('Falta el audio “' + (this.info(id)?.n || id) + '”'); return this.dec.decodeAudioData(await b.arrayBuffer()); })();
    this.pend.set(id, p); try { const b = await p; this.bufs.set(id, b); if (!this.pic.has(id)) this.pic.set(id, this.picos(b)); return b; } finally { this.pend.delete(id); }
  },
  /** Mínimos y máximos cada 256 muestras, para dibujar la onda. */
  picos(b) { const n = Math.ceil(b.length / 256), o = new Int8Array(n * 2), C = []; for (let c = 0; c < b.numberOfChannels; c++) C.push(b.getChannelData(c)); let m = .0001; const f = new Float32Array(n * 2); for (let i = 0; i < n; i++) { let a = 0, z = 0; for (const x of C) for (let k = i * 256, e = Math.min(b.length, k + 256); k < e; k += 2) { const v = x[k]; if (v < a) a = v; if (v > z) z = v; } f[2 * i] = a; f[2 * i + 1] = z; m = Math.max(m, -a, z); } for (let i = 0; i < f.length; i++) o[i] = f[i] / m * 127; return { d: o, n, m }; },
  grabado(i) { return i.instr && this.lib.instrumentos.find(x => x.id == i.instr); },
  zonas(i) { if (i.instr) return (this.lib.instrumentos.find(x => x.id == i.instr)?.zonas || []).map(z => [z[0], ...z.slice(1).map(f => 'libreria:' + f)]); return i.audio ? [[i.raiz ?? 60, i.audio]] : []; },
  ruido(c) { if (!this._r) { this._r = new AudioBuffer({ length: SR * 2, sampleRate: SR }); const d = this._r.getChannelData(0), r = rnd(99); for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1; } return this._r; },
  /** Todos los audios que un proyecto necesita para sonar. */
  usados(P) { const S = new Set(); for (const p of P.pistas) { if (p.inst?.tipo == 'bateria') p.inst.pads.forEach(d => d.s && S.add(d.s)); if (p.inst?.tipo == 'muestras') this.zonas(p.inst).forEach(z => z.slice(1).forEach(f => S.add(f))); } for (const p of P.pistas) for (const c of [...p.clips || [], ...Object.values(p.celdas || {})]) if (c.audio) S.add(c.audio); return S; },
  clave(c, P) { const a = this.info(c.audio) || {}, m = c.modo || 'libre'; if (m == 'libre' || !a.bpm) return null; if (m == 'repitch') return null; const s = +(c.semis || 0); if (!a.marcas && Math.abs(P.bpm / a.bpm - 1) < 2e-5 && !s) return null; return [c.audio, P.bpm, s, a.bpm, a.cero, a.marcas ? a.marcas.length + '_' + a.marcas[1] : ''].join('|'); },
  listo(c, P) {
    const a = this.info(c.audio) || {}, m = a.bpm ? c.modo || 'libre' : 'libre', spb = 60 / P.bpm, k = this.clave(c, P); let R;
    if (k) { const e = this.estir.get(k); if (!e?.buf) { this.estirar(c, P); return null; } R = { buf: e.buf, t0: e.b0 * spb, r: 1 }; }
    else { const b = this.bufs.get(c.audio); if (!b) { this.cargar(c.audio).then(() => this.alListo?.(c.audio), () => { }); return null; } if (m == 'libre') R = { buf: b, t0: 0, r: 2 ** ((c.semis || 0) / 12) }; else { const r = P.bpm / a.bpm; R = { buf: b, t0: -(a.cero || 0) / r, r }; } }
    if (c.rev) { let v = this.estir.get(R.buf); if (!v) { v = new AudioBuffer({ numberOfChannels: R.buf.numberOfChannels, length: R.buf.length, sampleRate: SR }); for (let i = 0; i < v.numberOfChannels; i++) v.copyToChannel(R.buf.getChannelData(i).slice().reverse(), i); this.estir.set(R.buf, v); } const D = v.duration / R.r, x = c.largo || c.dur || c.dv || 4, s1 = (c.off + x) * spb - R.t0; R = { buf: v, r: R.r, t0: c.off * spb - (D - s1) }; } return R;
  },
  async estirar(c, P) {
    const k = this.clave(c, P); if (!k) return this.cargar(c.audio); let e = this.estir.get(k); if (e) return e.p; const a = this.info(c.audio), semis = +(c.semis || 0), bpm = P.bpm; e = {}; this.estir.set(k, e); this.ocupado = (this.ocupado || 0) + 1; this.alTrabajar?.();
    return e.p = (async () => { try {
      const x = await this.cargar(c.audio), D = x.duration, spb = 60 / bpm; let M = a.marcas?.length > 1 ? a.marcas : [[a.cero || 0, 0], [(a.cero || 0) + 60 / a.bpm, 1]]; const ext = (i, j, s) => M[i][1] + (s - M[i][0]) * (M[j][1] - M[i][1]) / (M[j][0] - M[i][0]), n = M.length; const b0 = ext(0, 1, 0), bf = ext(n - 2, n - 1, D), mapa = [[0, 0], ...M.filter(q => q[0] > .02 && q[0] < D - .02 && a.marcas).map(q => [(q[1] - b0) * spb, q[0]]), [(bf - b0) * spb, D]], largo = Math.ceil((bf - b0) * spb * SR), can = Array.from({ length: x.numberOfChannels }, (_, i) => x.getChannelData(i).slice());
      const r = await Obrero.pedir('estirar', { canales: can, sr: SR, mapa, semis, largo }, can.map(z => z.buffer)), b = new AudioBuffer({ numberOfChannels: r.canales.length, length: largo, sampleRate: SR }); r.canales.forEach((z, i) => b.copyToChannel(z, i)); e.buf = b; e.b0 = b0; e.uso = Date.now(); this.podar(c.audio, P); this.alListo?.(c.audio); return b;
    } catch (er) { this.estir.delete(k); throw er; } finally { this.ocupado--; this.alTrabajar?.(); } })();
  },
  /** Libera memoria: versiones estiradas a tempos viejos y originales largos que ya no hacen falta. */
  podar(id, P) { const v = new Set(); for (const p of (this.proy || P).pistas) for (const c of [...p.clips || [], ...Object.values(p.celdas || {})]) if (c.audio) { const k = this.clave(c, this.proy || P); v.add(k || c.audio); if (p.inst?.audio) v.add(p.inst.audio); } const L = [...this.estir].filter(([k, e]) => typeof k == 'string' && e.buf && !v.has(k)); for (const [k, e] of L.sort((a, b) => a[1].uso - b[1].uso).slice(0, Math.max(0, L.length - 3))) { this.estir.delete(k); this.estir.delete(e.buf); } const b = this.bufs.get(id); if (b?.duration > 45 && !v.has(id)) this.bufs.delete(id); },
  async preparar(P, avisa) { const T = [...this.usados(P)], cl = P.pistas.flatMap(p => [...p.clips || [], ...Object.values(p.celdas || {})]).filter(c => c.audio && this.clave(c, P)); let n = 0; const tot = T.length + cl.length, F = []; const uno = async f => { try { await f(); } catch (e) { F.push(e.message); } avisa?.(++n, tot); }; const largos = new Set(cl.map(c => c.audio)), cola = T.filter(i => !largos.has(i)); await Promise.all(Array.from({ length: 8 }, async () => { while (cola.length) await uno(() => this.cargar(cola.shift())); })); for (const c of cl) await uno(() => this.estirar(c, P)); return [...new Set(F)]; },
  /** Suma un archivo de audio. Devuelve su ficha, con tempo, primer tiempo y tonalidad medidos. */
  async sumar(blob, nombre, op = {}) {
    const id = 'u-' + uid() + uid(); const bruto = await blob.arrayBuffer(), b = await this.dec.decodeAudioData(bruto.slice(0)).catch(() => { throw Error('El navegador no puede abrir “' + nombre + '”. Probá con WAV, MP3, FLAC u OGG.'); });
    const s = { id, n: nombre.replace(/\.[a-z0-9]{2,5}$/i, ''), d: +b.duration.toFixed(3), carpeta: op.carpeta || '', ext: (nombre.match(/\.([a-z0-9]{2,5})$/i)?.[1] || 'wav').toLowerCase(), c: 'Mis sonidos' }; this.bufs.set(id, b); this.pic.set(id, this.picos(b)); if (op.analizar !== false && b.duration > 1.4) Object.assign(s, await this.analizar(b), op.ficha); this.archivos.set(id, blob); this.porId.set(id, s); try { await Caja.guardar('audios', id, blob); this.archivos.delete(id); } catch { this.lleno = true; } this.usuario.push(s); this.guardarLista(); if (b.duration > 60 && !op.queda) setTimeout(() => this.proy && this.podar(id, this.proy), 6e4); return s;
  },
  async analizar(b) { const n = b.length, m = new Float32Array(n), C = b.numberOfChannels; for (let c = 0; c < C; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) m[i] += d[i] / C; } const r = await Obrero.pedir('analizar', { mono: m, sr: b.sampleRate }, [m.buffer]); const o = {}; if (r.bpm) { o.bpm = r.bpm; o.cero = r.cero; if (r.marcas) o.marcas = r.marcas; } if (r.tono != null && b.duration > 4) { o.tono = r.tono; o.escala = r.escala; } return o; },
  guardarLista() { clearTimeout(this._g); this._g = setTimeout(() => Caja.guardar('cosas', 'usuario', this.usuario).catch(() => { }), 300); }
};
