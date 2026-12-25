{
const $ = id => document.getElementById(id), CL = 'mesa-delectrico-1', SEG = { '-3': 'Si menor (−3)', '-2': 'Do menor (−2)', 0: 'Re menor (original)', 2: 'Mi menor (+2)' };
let INFO, E, ids, sel = 'voz', par = 'vol', zoom = 0, ctx, g, an, son = null, pos = 0, picos = {}, hist = [], fut = [], modo = 'partes', rango = null, mas = false, base, dbl = 0, nube = null, listo = false;
const EDIT = ['vol', 'filtro', 'limpia', 'graves', 'medios', 'agudos', 'comp', 'dist', 'wob', 'fas', 'coro', 'trem', 'rev', 'eco', 'bombeo', 'cede'], cl = x => JSON.parse(JSON.stringify(x));
const lim = (v, a, b) => Math.max(a, Math.min(b, v)), fmt = (k, v) => { const u = PARAM[k][4]; if (k === 'vol' && v <= -39.9) return 'silencio'; return u === 'Hz' ? (v >= 1000 ? (v / 1000).toFixed(1).replace('.', ',') + ' kHz' : Math.round(v) + ' Hz') : u === 'dB' ? (v > 0 ? '+' : '') + v.toFixed(1).replace('.', ',') + ' dB' : Math.round(v) + '%'; };
const aY = (k, v) => { const [, a, b] = PARAM[k]; return LOG.has(k) ? Math.log(v / a) / Math.log(b / a) : (v - a) / (b - a); };
const deY = (k, y) => { const [, a, b] = PARAM[k]; y = lim(y, 0, 1); return LOG.has(k) ? a * (b / a) ** y : a + (b - a) * y; };
const esc = t => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), grupo = id => E.gr.find(x => x.id === id), que = id => NOMBRES[fte(E, id)];
const nombre = id => { if (grupo(id)) return grupo(id).n; if (!E.p[id].de) return que(id)[0]; const L = [...(E.q.includes(E.p[id].de) || !INFO.pistas[E.p[id].de] ? [] : [0]), ...E.ex.filter(i => E.p[i].de === E.p[id].de)], n = L.indexOf(id); return que(id)[0] + (n ? ' ' + (n + 1) : ''); };
// La parte elegida: [desde, hasta) en compases. Sin parte elegida, los controles mueven toda la cancion
const parte = () => rango && rango[0] < E.len ? [rango[0], Math.min(rango[1], E.len)] : null, CERCA = 1e-4, zona = i => [E.sec[i][1], E.sec[i + 1]?.[1] ?? E.len], cualParte = () => { const t = parte(); return t ? E.sec.findIndex((_, i) => zona(i)[0] === t[0] && zona(i)[1] === t[1]) : -1; };
const nomParte = () => { const t = parte(), i = cualParte(); return !t ? 'toda la canción' : i >= 0 ? E.sec[i][0] : `el tramo de ${hora(t[0])} a ${hora(t[1])}`; };
const mira = () => { const t = parte(), b = actual(); return !t || (b >= t[0] && b < t[1]) ? b : t[0] + CERCA; };
const hora = b => { const s = b * BAR(); return `${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`; };
const abiertos = new Set(), todas = new Set(), plegados = new Set();                    // que canales estan desplegados: es de la vista, no de la mezcla
const curvaDe = (id, k = par) => E.p[id].c[k], usada = (id, k) => { const c = E.p[id].c[k]; return c.length > 1 || Math.abs(c[0][1] - PARAM[k][3]) > 1e-6; };
let FILAS = [], ALTO = 0;
// Arma la lista de filas visibles: grupos, canales y, si el canal esta abierto, un carril por cada automatizacion
function filas() {
  ids = idsDe(INFO, E); if (!TODAS().includes(sel)) sel = ids.includes('voz') ? 'voz' : ids[0] ?? 'master';
  const L = [], ya = new Set(); let y = 0; const mete = (f, h) => { L.push({ ...f, y, h }); y += h; };
  const pista = (id, den) => { mete({ id, k: par, den }, H); if (!abiertos.has(id)) return; const ks = EDIT.filter(k => tiene(id, k)), us = ks.filter(k => usada(id, k)), ver = todas.has(id) ? ks : us; for (const k of ver) mete({ id, k, den, car: true }, HC); if (us.length < ks.length) mete({ id, den, mas: todas.has(id) ? 'Ver solo las que se usan' : `Ver las otras ${ks.length - us.length}` }, 36); };
  for (const id of ids) { const x = E.gr.find(q => q.ids.includes(id)); if (!x) pista(id); else if (!ya.has(x.id)) { ya.add(x.id); pista(x.id); if (!plegados.has(x.id)) for (const i of x.ids) pista(i, true); } }
  pista('master'); FILAS = L; ALTO = y;
}
const tiene = (id, k) => !(id === 'master' && ['rev', 'eco', 'bombeo', 'cede'].includes(k));
const ayuda = t => $('ay').textContent = t || (modo === 'puntos' ? 'Clic sobre la línea para agregar un punto. Arrastralo para moverlo, doble clic para borrarlo.' : 'Hacé clic en un sonido, en la parte que quieras cambiar, y mové los controles de abajo.');

// ---------- guardar ----------
let tg, escribiendo = false, pend = false;
function guardar() {
  E.t = Date.now(); try { localStorage.setItem(CL, JSON.stringify(E)); } catch { }
  clearTimeout(tg); tg = setTimeout(subir, 1500);
}
async function subir() {
  if (!nube) return; if (escribiendo) { pend = true; return; } escribiendo = true;
  try { await nube.set({ json: JSON.stringify(E), t: E.t }); } catch { } escribiendo = false; if (pend) { pend = false; subir(); }
}
const valido = x => x && x.v === 1 && x.p?.voz && x.p.master && INFO.tonos.includes(x.tono);
const firma = (e = E) => e.tono + '|' + e.bpm + '|' + idsDe(INFO, e).map(i => i + fte(e, i) + e.p[i].v).join() + JSON.stringify([e.tr, e.len, e.ver, idsDe(INFO, e).map(i => [e.p[i].clips, e.p[i].d, e.p[i].notas?.length])]);
function antes() { hist.push(JSON.stringify(E)); if (hist.length > 80) hist.shift(); fut = []; }
function cambio(todo = true) { guardar(); if (todo) pintar(); else dibujar(); }
function volver(a, b) { if (!a.length) return; const f = firma(); b.push(JSON.stringify(E)); E = JSON.parse(a.pop()); filas(); if (son && firma() !== f) saltar(actual()); cambio(); }
const leer = async (k, solo) => { let f, b; do { f = firma(); b = await traer(INFO, E, k, solo); } while (f !== firma()); return b; };   // si cambian el sonido mientras baja, vuelve a pedir

// ---------- sonar en vivo ----------
const R = () => E.bpm / INFO.bpm, BAR = () => 240 / E.bpm;
function crear() {
  ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: SR, latencyHint: 'playback' }); an = ctx.createAnalyser(); an.fftSize = 2048; an.connect(ctx.destination); g = grafo(ctx, INFO, an, false, true);
}
async function tocar(desde) {
  if (!ctx) crear(); ctx.resume(); const mio = son = { fin: false, src: [], blo: new Set(), lis: new Set(), esperando: true }; pos = lim(desde, 0, E.len - .1);
  $('play').textContent = 'Cargando'; const k = Math.floor(pos / BLOQUE);
  try { const bufs = await leer(k); if (mio.fin) return;
    const t0 = ctx.currentTime + .12; Object.assign(mio, { t0, b0: pos, esperando: false, ult: t0, G: null });
    aplicar(g, E, INFO, ctx.currentTime, pos, true); mio.src.push(...sonar(g, INFO, E, bufs, k, t0, pos, R())); mio.blo.add(k); mio.lis.add(k); $('play').textContent = 'Pausa';
    traer(INFO, E, Math.min(k + 1, Math.ceil(E.len / BLOQUE) - 1)).catch(() => { }); tic();
  } catch (e) { parar(); ayuda(e.message + '. Probá de nuevo.'); }
}
function parar() { if (son) { son.fin = true; if (son.t0) pos = actual(); for (const s of son.src) try { s.stop(); } catch { } } son = null; $('play').textContent = 'Reproducir';
  if (g) for (const id in g.tr) { g.tr[id].du.gain.cancelScheduledValues(0); g.tr[id].du.gain.setTargetAtTime(1, ctx.currentTime, .01); } }
function saltar(b) { const iba = !!son; if (iba) parar(); pos = lim(b, 0, E.len - .1); if (iba) tocar(pos); else dibujar(); }
// Cambia el sonido de una pista sin frenar el tema: baja el nuevo y lo cruza con el viejo
async function cambiarSon(id, v, nuevo) {
  if (E.p[id].v === v && !nuevo) return; if (!nuevo) antes(); E.p[id].v = v; cambio(); const s = son; if (!s) return; if (!s.t0) return; const nombreV = sonidos(fte(E, id)).find(o => o[0] === v)[1]; ayuda(`Cargando ${nombreV}…`);
  try { const k = Math.floor(actual() / BLOQUE), L = [k, k + 1].filter(q => s.lis.has(q)), B = await Promise.all(L.map(q => traer(INFO, E, q, id))); if (s.fin || E.p[id].v !== v) return;
    aplicar(g, E, INFO, ctx.currentTime, actual()); const viejos = s.src.filter(x => x.pid === id), t = ctx.currentTime; for (const x of viejos) { x.sal.gain.cancelScheduledValues(t); x.sal.gain.setTargetAtTime(0, t, .006); try { x.stop(t + .04); } catch { } } s.src = s.src.filter(x => x.pid !== id);
    [...new Set([...L, ...[k + 1].filter(q => s.lis.has(q))])].forEach((q, i) => { if (B[i]) s.src.push(...sonar(g, INFO, E, B[i], q, s.t0, s.b0, R())); }); ayuda(`Sonando: ${nombreV}.`);
  } catch (e) { ayuda(e.message + '. Probá de nuevo.'); }
}
const CORRE = [[0, 'igual, encima'], [1, 'corrido 1/16'], [2, 'corrido 1/8'], [3, 'corrido 3/16'], [4, 'corrido 1/4'], [8, 'corrido medio compás']];
const nuevoCanal = () => 'c' + (1 + Math.max(0, ...E.ex.map(i => +i.slice(1))));
const sonidos = f => [...(INFO.pistas[f] ? [['orig', ORIG[f] ?? 'Original']] : []), ...Object.entries(INFO.variantes[f] ?? {}).map(([v, d]) => [v, d.n])], opciones = id => { const o = grupo(id) || id === 'master' ? [] : sonidos(fte(E, id)); return o.length > 1 ? o : []; };
const actual = () => son && son.t0 ? Math.max(son.b0, son.b0 + (ctx.currentTime - son.t0) / BAR()) : pos;
function tic() {
  if (!son || son.esperando) return; const s = son, hasta = ctx.currentTime + (document.hidden ? 1.6 : .18), bEn = t => s.b0 + (t - s.t0) / BAR();
  for (s.ult = Math.max(s.ult, ctx.currentTime); s.ult < hasta; s.ult += .02) aplicar(g, E, INFO, s.ult, bEn(s.ult));
  const G = golpesDe(INFO, E); if (s.G !== G) { const b = s.G ? s.gb : s.b0 - .001; s.G = G; s.gi = G.findIndex(q => q > b); if (s.gi < 0) s.gi = 1e9; }
  while (G[s.gi] !== undefined && s.t0 + (G[s.gi] - s.b0) * BAR() < hasta) { const q = s.gb = G[s.gi++], t = s.t0 + (q - s.b0) * BAR(); if (t > ctx.currentTime - .02) bombear(g, E, Math.max(t, ctx.currentTime), q, R()); }
  const k = Math.floor(actual() / BLOQUE) + 1;
  if (k * BLOQUE < E.len && !s.blo.has(k)) { s.blo.add(k); leer(k).then(b => { if (s.fin) return; s.lis.add(k); s.src = s.src.slice(-260); s.src.push(...sonar(g, INFO, E, b, k, s.t0, s.b0, R())); if ((k + 1) * BLOQUE < E.len) traer(INFO, E, k + 1).catch(() => { }); }).catch(e => { ayuda(e.message); s.blo.delete(k); }); }
  if (actual() >= E.len) { if (grab) grabar(); parar(); pos = 0; dibujar(); }
}
setInterval(tic, 45);

// ---------- dibujo ----------
const cv = $('cv'), rg = $('regla'), eq = $('eq'), alto = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--h'));
let W = 600, px = 4, H = 52, sx = 0, sy = 0, VH = 400; const HC = 44;
function medir() { H = alto(); W = $('lin').clientWidth; px = W / E.len * 2 ** zoom; $('esp').style.width = px * E.len + 'px'; sx = $('lin').scrollLeft; VH = $('cuerpo').clientHeight; dibujar(); }
function lienzo(c, w, h) { const d = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); c.style.width = w + 'px'; c.style.height = h + 'px'; } const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); return x; }
let pedido = 0; function dibujar() { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; dibujarYa(); }); }
const suelta = id => ['golpes', 'redoble', 'gtr_quiebre'].includes(fte(E, id)), esToma = id => fte(E, id) === 'toma', vista = {};
// Dibujo de cada canal, ya acomodado a la estructura del tema: un valor por semicorchea
function picosDe(id) {
  const N = Math.ceil(E.len * 16), P = new Float32Array(N); if (suelta(id) || esToma(id)) {
    for (const e of eventos(INFO, E, id)) { const n = e.largo ? e.largo * 16 : e.hasta ? Math.max(1, (e.hasta - e.b) * 16) : e.p === 4 && suelta(id) ? 24 : suelta(id) && fte(E, id) !== 'redoble' ? 3 : 1, i0 = Math.round(e.b * 16); for (let j = 0; j < n; j++) { const b = e.b + j / 16; if (e.desde && b < e.desde || e.hasta && b >= e.hasta || i0 + j < 0) continue; if (i0 + j < N) P[i0 + j] = Math.max(P[i0 + j], (e.g ?? 1) * (e.largo ? .6 : Math.exp(-j / 6))); } }
  } else { const Q = picos[fte(E, id) + '/' + E.p[id].v], d = E.p[id].d || 0; if (Q) for (const [t, l, s] of clipsDe(E, id)) for (let j = 0; j < l * 16; j++) { const k = Math.round(t * 16 + j + d); if (k < N) P[k] = Q[Math.round(s * 16 + j)] || 0; } }
  return P;
}
function verPicos() { for (const id of idsDe(INFO, E)) { const p = E.p[id], f = JSON.stringify([fte(E, id), p.v, p.d, p.clips, p.notas, E.len, suelta(id) && E.tr]); if (vista[id]?.f !== f) vista[id] = { f, P: picosDe(id) }; } }
const TODAS = () => [...ids, ...E.gr.map(x => x.id), 'master'];
function dibujarYa() {
  const alt_ = Math.min(VH, ALTO), x = lienzo(cv, W, alt_), r = lienzo(rg, rg.parentElement.clientWidth - rg.previousElementSibling.offsetWidth, 44), a = sx / px, b = (sx + W) / px, X = q => q * px - sx;
  x.font = r.font = "500 14px 'Barlow Semi Condensed',sans-serif"; const paso = px > 30 ? 1 : px > 9 ? 4 : px > 4.4 ? 8 : 16;
  E.sec.forEach(([n, s], i) => { const f = E.sec[i + 1]?.[1] ?? E.len, drop = n.startsWith('Drop'); r.fillStyle = drop ? '#4a2c1b' : i % 2 ? '#23282b' : '#1d2022'; r.fillRect(X(s), 0, (f - s) * px, 26);
    r.save(); r.beginPath(); r.rect(X(s), 0, (f - s) * px - 3, 26); r.clip(); r.fillStyle = '#eef1f1'; r.fillText(n, Math.max(X(s), 0) + 5, 18); r.restore();
    if (drop) { x.fillStyle = '#ff8b450f'; x.fillRect(X(s), 0, (f - s) * px, alt_); } });
  r.fillStyle = '#a3adb1'; r.font = "13px 'Barlow Semi Condensed',sans-serif";
  for (let q = Math.floor(a / paso) * paso; q < b; q += paso) { x.fillStyle = q % 8 ? '#1f2325' : '#2c3235'; x.fillRect(X(q), 0, 1, alt_); const s = q * BAR(); if (paso > 1 || q % 2 === 0) r.fillText(`${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`, X(q) + 3, 40); }
  sy = $('cuerpo').scrollTop; cv.style.transform = `translateY(${Math.max(0, Math.min(sy, ALTO - alt_))}px)`; const oy = Math.max(0, Math.min(sy, ALTO - alt_));
  for (const f of FILAS) { const { id, k, h } = f, y = f.y - oy; if (y > alt_ || y + h < 0) continue; const gr = grupo(id), P = f.car || f.mas ? null : gr ? null : vista[id]?.P, cal = E.p[id].m;
    if (f.car || f.mas) { x.fillStyle = '#0d0f10'; x.fillRect(0, y, W, h); } else if (gr) { x.fillStyle = '#ffffff0a'; x.fillRect(0, y, W, h); } if (id === sel && !f.mas) { x.fillStyle = '#3fd0dc12'; x.fillRect(0, y, W, h); }
    if (P) { x.fillStyle = cal ? '#30363a' : '#56636a'; for (let p = 0; p < W; p++) { const i0 = Math.floor((p + sx) / px * 16), i1 = Math.max(i0 + 1, Math.floor((p + 1 + sx) / px * 16)); let m = 0; for (let j = i0; j < i1; j++) m = Math.max(m, P[j] || 0); if (m) { const z = m * (h - 10) * .5; x.fillRect(p, y + h / 2 - z, 1, 2 * z); } } }
    if (!f.car && !f.mas && !gr && E.p[id].clips) { x.fillStyle = '#a3adb1'; for (const [t, l] of E.p[id].clips) { if (t > 0) x.fillRect(X(t), y + 3, 1, h - 7); if (t + l < E.len) x.fillRect(X(t + l), y + 3, 1, h - 7); } }
    x.fillStyle = '#363c40'; x.fillRect(0, y + h - 1, W, 1); if (f.mas || !tiene(id, k)) continue;
    const c = curvaDe(id, k), Y = v => y + h - 6 - aY(k, v) * (h - 13), viva = id === sel && (!f.car || k === par); x.strokeStyle = cal ? '#5b6a6d' : f.car && c.length < 2 ? '#5f8f95' : '#3fd0dc'; x.lineWidth = viva ? 2.2 : 1.5; x.beginPath(); x.moveTo(0, Y(valor(c, a, LOG.has(k))));
    for (const [q, v] of c) if (q > a && q < b) x.lineTo(X(q), Y(v)); x.lineTo(W, Y(valor(c, b, LOG.has(k)))); x.stroke();
    if (modo === 'puntos' && (c.length > 1 || id === sel || f.car)) for (const p of c) { const [q, v] = p; if (X(q) < -6 || X(q) > W + 6) continue; x.beginPath(); x.arc(X(q), Y(v), p === arr?.p ? 6 : viva ? 4.5 : 3, 0, 7); x.fillStyle = p === arr?.p ? '#ff8b45' : '#141617'; x.fill(); x.stroke(); } }
  // la parte elegida y los silencios, a la vista
  const t = parte(), fs = t && FILAS.find(f => f.id === sel && !f.car && !f.mas); if (fs) { x.fillStyle = '#3fd0dc26'; x.fillRect(X(t[0]), fs.y - oy, (t[1] - t[0]) * px, fs.h); x.strokeStyle = '#3fd0dc'; x.lineWidth = 2; x.strokeRect(X(t[0]) + 1, fs.y - oy + 1, (t[1] - t[0]) * px - 2, fs.h - 3); r.fillStyle = '#3fd0dc'; r.fillRect(X(t[0]), 24, (t[1] - t[0]) * px, 3); }
  for (const c of cortesDe(E)) for (const f of FILAS) if (!f.mas && !f.car && f.id !== 'master' && !grupo(f.id) && !c.deja.includes(fte(E, f.id))) { x.fillStyle = '#141617cc'; x.fillRect(X(c.a), f.y - oy, Math.max(2, (c.b - c.a) * px), f.h - 1); }
  cabezal(); dibEq();
}
function cabezal() { const b = actual(), s = b * BAR(), n = E.sec.filter(z => z[1] <= b + .001).pop(); $('cab_').style.transform = `translateX(${b * px}px)`; const t = `${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`; const el = $('pos'); if (el.dataset.t !== t + n[0]) { el.dataset.t = t + n[0]; el.innerHTML = '<b></b> '; el.firstChild.textContent = t; el.append(n[0]); } }
const FQ = Float32Array.from({ length: 120 }, (_, i) => 20 * 1000 ** (i / 119)), fx = f => Math.log(f / 20) / Math.log(1000); let oc, nd;
const PUN = [['limpia', 0], ['graves', 90], ['medios', 1300], ['agudos', 8000], ['filtro', 0]];
const enPos = k => valor(E.p[sel].c[k], mira(), LOG.has(k));
function puntosEq(w, h) { return PUN.map(([k, f]) => f ? [k, fx(f) * w, h / 2 - enPos(k) / 20 * h / 2] : [k, fx(enPos(k)) * (w - 16) + 8, h / 2]); }
function dibEq() {
  const w = eq.clientWidth, h = 128, x = lienzo(eq, w, h); eq.style.width = '100%'; oc ??= new OfflineAudioContext(1, 1, SR); nd ??= Object.fromEntries(PUN.map(([k]) => [k, oc.createBiquadFilter()]));
  const cfg = { limpia: ['highpass', enPos('limpia'), 0], graves: ['lowshelf', 130], medios: ['peaking', 1300, .8], agudos: ['highshelf', 6000], filtro: ['lowpass', enPos('filtro'), 1] }, tot = new Float32Array(120), m = new Float32Array(120), f = new Float32Array(120);
  for (const k in cfg) { const n = nd[k]; n.type = cfg[k][0]; n.frequency.value = cfg[k][1]; n.Q.value = cfg[k][2] ?? .7; if (['graves', 'medios', 'agudos'].includes(k)) n.gain.value = enPos(k); n.getFrequencyResponse(FQ, m, f); for (let i = 0; i < 120; i++) tot[i] += 20 * Math.log10(m[i] + 1e-5) * (k === 'filtro' ? 2 : 1); }
  x.font = "13px 'Barlow Semi Condensed',sans-serif"; x.fillStyle = '#7f8a8e'; for (const [q, t] of [[60, '60'], [250, '250'], [1000, '1k'], [4000, '4k'], [12000, '12k']]) { x.fillStyle = '#262b2e'; x.fillRect(fx(q) * w, 0, 1, h); x.fillStyle = '#a3adb1'; x.fillText(t, fx(q) * w + 3, h - 5); } x.fillStyle = '#363c40'; x.fillRect(0, h / 2, w, 1);
  x.strokeStyle = '#3fd0dc'; x.lineWidth = 2; x.beginPath(); tot.forEach((v, i) => { const y = h / 2 - lim(v, -21, 21) / 20 * h / 2; i ? x.lineTo(i / 119 * w, y) : x.moveTo(0, y); }); x.stroke();
  for (const [k, a, b] of puntosEq(w, h)) { x.beginPath(); x.arc(a, b, 6, 0, 7); x.fillStyle = k === par ? '#ff8b45' : '#eef1f1'; x.fill(); }
}
// Medidores: la barra es el volumen promedio, la rayita el pico, y el numero el pico de los ultimos dos segundos
const niv = {}; let ulM = 0; const buf = new Float32Array(2048), dB = x => 20 * Math.log10(x + 1e-6), pct = d => lim((d + 48) / 48 * 100, 0, 100);
function medidores() {
  const n = performance.now(); if (n - ulM < 50) return; const dt = n - ulM; ulM = n; const V = [], suena = son && !son.esperando;
  for (const el of document.querySelectorAll('.vu')) { const id = el.dataset.vu, q = niv[id] ??= { r: -90, p: -90, t: 0, l: -90 }, a = suena && g ? id === 'master' ? an : g.tr[id]?.an : null; let m = 0, e = 0;
    if (a) { a.getFloatTimeDomainData(buf); for (const v of buf) { m = Math.max(m, Math.abs(v)); e += v * v; } } const r = dB(Math.sqrt(e / 2048)), p = dB(m); q.r = r > q.r ? r : Math.max(r, q.r - dt * .03); if (p >= q.p || n - q.t > 2000) { q.p = p; q.t = n; } q.l = Math.max(r, q.l - dt * .004); V.push([id, q, el]); }
  const top = new Set(V.filter(([id, q]) => id !== 'master' && !grupo(id) && q.l > -40).sort((a, b) => b[1].l - a[1].l).slice(0, 3).map(v => v[0]));
  for (const [id, q, el] of V) { const [i, b] = el.children; i.style.width = pct(q.r) + '%'; el.style.setProperty('--p', pct(q.p) + '%'); const t = q.p < -60 ? '' : q.p.toFixed(0).replace('-', '−'); if (b.textContent !== t) b.textContent = t; el.classList.toggle('top', top.has(id)); el.classList.toggle('rojo', id === 'master' && q.p > -.3); }
}
function cuadro() { if (INFO) { cabezal(); medidores(); if (son && !son.esperando) { valoresVivos(); 
  if (zoom > 0 && !arr) { const X = actual() * px - $('lin').scrollLeft; if (X > W * .85 || X < 0) $('lin').scrollLeft = actual() * px - W * .15; } } } requestAnimationFrame(cuadro); }
let ulV = 0; function valoresVivos() { const n = performance.now(); if (n - ulV < 120) return; ulV = n; let mov = false; for (const k of EDIT) if (tiene(sel, k) && E.p[sel].c[k].length > 1) { mov = true; const i = $('p-' + k); if (!i) continue; if (document.activeElement !== i) i.value = aY(k, enPos(k)); $('o-' + k).textContent = fmt(k, enPos(k)); } if (mov) dibEq(); }

// ---------- panel ----------
function pintar() {
  filas(); verPicos(); document.body.classList.toggle('puntos', modo === 'puntos'); $('modo').textContent = modo === 'puntos' ? 'Volver a modo simple' : 'Editar con puntos'; $('esp').style.height = ALTO + 'px';
  $('cab').innerHTML = FILAS.map(f => { const { id, k } = f, gr = grupo(id), n = esc(nombre(id)), den = f.den ? ' den' : '';
    if (f.mas) return `<div class="mas${den}" style="height:${f.h}px"><button data-mas="${id}">${f.mas}</button></div>`;
    if (f.car) return `<div class="car${den}${id === sel && k === par ? ' on' : ''}" style="height:${f.h}px" data-id="${id}" data-k="${k}" data-h="${PARAM[k][5]}">${PARAM[k][0]}</div>`;
    return `<div class="t${den}${gr ? ' gr' : ''}${id === sel ? ' on' : ''}" data-id="${id}"><button class="ab" aria-expanded="${abiertos.has(id)}" aria-label="Ver las automatizaciones de ${n}" data-h="Abre el canal y muestra todas sus automatizaciones, una debajo de la otra.">${abiertos.has(id) ? '▾' : '▸'}</button><span>${n}</span>${id === 'master' ? '' : `<button class="m" aria-pressed="${E.p[id].m}" aria-label="Silenciar ${n}" data-h="Silenciar.">M</button><button class="s" aria-pressed="${E.p[id].s}" aria-label="Escuchar solo ${n}" data-h="Escuchar solo esto.">S</button>`}<div class="vu" data-vu="${id}" data-h="Volumen de este canal en este momento, en dB. En naranja, los tres que más están tirando."><i></i><b></b></div></div>`; }).join('');
  titulo(); $('par').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === par)); $('bpm').value = E.bpm; $('bpmv').textContent = E.bpm; $('tono').value = E.tono; $('sc').setAttribute('aria-pressed', E.sc); $('sc').textContent = 'Sidechain ' + (E.sc ? 'sí' : 'no'); $('des').disabled = !hist.length; $('reh').disabled = !fut.length;
  const gs = grupo(sel); $('nom').textContent = nombre(sel); $('que').textContent = gs ? 'Grupo: ' + gs.ids.map(nombre).join(', ') + '.' : que(sel)[1];
  donde();
  const op = opciones(sel); $('son').innerHTML = op.length ? '<span>Sonido</span>' + op.map(([v, n]) => `<button data-v="${v}" aria-pressed="${E.p[sel].v === v}">${n}</button>`).join('') : gs ? `<span>Grupo</span><button data-g="pl">${plegados.has(sel) ? 'Mostrar' : 'Plegar'} canales</button><button data-g="ed">Editar grupo</button><button data-g="de">Desagrupar</button>` : suelta(sel) ? '<button data-g="tr">Elegir en Antes del drop</button>' : esToma(sel) ? `<span>${E.p[sel].notas.length} golpes grabados</span><button data-g="to">Seguir tocando</button>` : ''; if (!gs && sel !== 'master') $('son').innerHTML += (E.p[sel].de && !esToma(sel) ? `<label>Suena <select data-d aria-label="Corrimiento">${CORRE.map(([d, n]) => `<option value="${d}"${d === (E.p[sel].d || 0) ? ' selected' : ''}>${n}</option>`).join('')}</select></label>` : '') + `<button data-g="du" data-h="Suma otro canal igual, para que el sonido esté doble: encima, o corrido para que pegue el doble de veces.">Duplicar</button>` + `<button data-g="qu" class="qu" data-h="Saca este sonido del tema. Lo podés volver a poner con Agregar sonido.">Quitar</button>`;
  $('pr').innerHTML = EDIT.filter(k => tiene(sel, k) && (mas || modo === 'puntos' || BASICOS.includes(k))).map(k => `<div class="k" data-h="${PARAM[k][5]}"><label for="p-${k}">${PARAM[k][0]}${modo === 'puntos' && E.p[sel].c[k].length > 1 ? `<button data-ver="${k}">curva</button>` : ''}${VEL[k] ? `<select data-vel="${k}" aria-label="Velocidad de ${PARAM[k][0]}">${VUELTA.map(([q, n]) => `<option value="${q}"${q === E.p[sel].r[k] ? ' selected' : ''}>${n}</option>`).join('')}</select>` : ''}</label><output id="o-${k}">${fmt(k, enPos(k))}</output><input id="p-${k}" data-k="${k}" type="range" min="0" max="1" step="0.005" value="${aY(k, enPos(k))}"></div>`).join('');
  const n = PARAM[par][0], pt = modo === 'puntos', t = parte(), B = (f, h, x) => `<button data-f="${f}" data-h="${h}">${x}</button>`;
  $('fun').innerHTML = (pt ? '' : B('mas', 'Muestra compresión, filtros, phaser, chorus, trémolo y sidechain.', mas ? 'Menos controles' : 'Más controles')) + (t || pt ? B('entra', t ? 'El sonido entra de a poco en esta parte.' : 'Agrega una subida de 8 compases que termina donde está el cabezal naranja.', 'Entrada gradual') + B('sale', t ? 'El sonido se va de a poco al final de esta parte.' : 'Agrega una bajada de 8 compases que empieza donde está el cabezal naranja.', 'Salida gradual') : '') + (t ? B('calla', 'Este sonido no suena en esta parte.', 'Que no suene acá') + B('oir', 'Lleva el tema al comienzo de esta parte y lo reproduce.', 'Escuchar esta parte') : '') + (t && !pt && sel !== 'master' && !grupo(sel) ? '<span class="corte"></span>' + B('copiar', 'Copia este pedazo del sonido, con sus ajustes. (Ctrl+C)', 'Copiar') + B('pegar', 'Pega lo copiado al principio del tramo elegido. (Ctrl+V)', 'Pegar') + (suelta(sel) ? '' : B('repetir', 'Pone una copia justo después. Apretalo varias veces para seguir repitiendo. (Ctrl+D)', 'Repetir al lado') + B('vaciar', 'Borra este pedazo: acá no suena nada. (Supr)', 'Borrar pedazo')) : '') + (pt ? B('plana', 'Borra los puntos de esta curva y deja un valor fijo.', 'Aplanar: ' + n) : '') + B('orig', 'Vuelve este sonido a como estaba al principio.', 'Restaurar sonido') + B('todo', 'Vuelve toda la mesa a la mezcla de partida. Se puede deshacer.', 'Restaurar todo'); dibujar();
}
const BASICOS = ['vol', 'graves', 'medios', 'agudos', 'dist', 'rev', 'eco'];
function donde() {
  const t = parte(), el = $('donde'); el.hidden = modo === 'puntos'; if (el.hidden) return;
  el.innerHTML = `<span>Estás cambiando <b>${esc(nombre(sel))}</b> en</span><select id="tr" aria-label="Parte de la canción"><option value="-1">toda la canción</option>${t && cualParte() < 0 ? '<option value="x" selected>un tramo a mano</option>' : ''}${E.sec.map(([n, b], i) => `<option value="${i}"${i === cualParte() ? ' selected' : ''}>${esc(n)} (${hora(b)})</option>`).join('')}</select><span>${t ? `de ${hora(t[0])} a ${hora(t[1])}. El resto queda igual.` : 'Para tocar una sola parte, hacé clic en ella en la línea de tiempo, o arrastrá para elegir un tramo.'}</span>`;
}
// Suma d (en recorrido de perilla) a una curva: entera, o solo dentro de la parte elegida
function correr(c, k, d, t) {
  const l = LOG.has(k), S = v => deY(k, aY(k, v) + d); if (!t) return c.map(([b, v]) => [b, S(v)]); const [a, z] = t;
  return [...c.filter(p => p[0] < a), ...(a > 0 ? [[a, valor(c, a, l)]] : []), [a, S(valor(c, a + CERCA, l))], ...c.filter(p => p[0] > a && p[0] < z).map(([b, v]) => [b, S(v)]), [z, S(valor(c, z - CERCA, l))], ...(z < E.len ? [[z, valor(c, z + CERCA, l)]] : []), ...c.filter(p => p[0] > z)];
}
function mover(k, y, desde) { const act = aY(k, valor(desde, mira(), LOG.has(k))); E.p[sel].c[k] = correr(desde, k, y - act, parte()); if (modo !== 'puntos') par = k; const i = $('p-' + k); if (i && document.activeElement !== i) i.value = y; if ($('o-' + k)) $('o-' + k).textContent = fmt(k, enPos(k)); if (modo !== 'puntos') ayuda(`${PARAM[k][0]} de ${nombre(sel)} en ${nomParte()}: ${fmt(k, enPos(k))}`); cambio(false); }

function inicio() {
  const pk = t => Float32Array.from(t, c => (c.charCodeAt(0) - 48) / 61); for (const i in INFO.pistas) picos[i + '/orig'] = pk(INFO.pistas[i].picos); for (const i in INFO.variantes) for (const v in INFO.variantes[i]) picos[i + '/' + v] = pk(INFO.variantes[i][v].picos);
  $('par').innerHTML += EDIT.map(k => `<button data-k="${k}" data-h="${PARAM[k][5]}">${PARAM[k][0]}</button>`).join(''); $('tono').innerHTML = [...INFO.tonos].sort((a, b) => a - b).map(t => `<option value="${t}">${SEG[t] ?? t}</option>`).join('');
  $('play').disabled = false; $('play').textContent = 'Reproducir'; listo = true; pintar(); medir(); ayuda(); const ro = new ResizeObserver(medir); ro.observe($('lin')); ro.observe($('cuerpo')); $('cuerpo').onscroll = dibujar; requestAnimationFrame(cuadro);
}

// ---------- eventos ----------
$('play').onclick = () => son ? (parar(), dibujar()) : tocar(pos);
$('par').onclick = e => { const k = e.target.dataset?.k; if (k) { par = k; pintar(); ayuda(PARAM[k][5]); } };
const alterna = (S, x) => S.has(x) ? S.delete(x) : S.add(x);
$('cab').onclick = e => { const mas = e.target.dataset?.mas; if (mas) { alterna(todas, mas); return pintar(); } const ca = e.target.closest('.car'); if (ca) { sel = ca.dataset.id; par = ca.dataset.k; pintar(); return ayuda(PARAM[par][5]); }
  const t = e.target.closest('.t'); if (!t) return; const id = t.dataset.id, b = e.target.closest('button'); if (b?.className === 'ab') { alterna(abiertos, id); sel = id; if (!tiene(sel, par)) par = 'vol'; pintar(); } else if (b) { antes(); const q = b.className; E.p[id][q] = !E.p[id][q]; cambio(); } else { if (sel !== id) rango = null; sel = id; if (!tiene(sel, par) || modo !== 'puntos') par = 'vol'; pintar(); } };
$('lin').onscroll = () => { sx = $('lin').scrollLeft; dibujar(); };
const zum = d => { const c = actual(); zoom = lim(zoom + d, 0, 5); medir(); $('lin').scrollLeft = c * px - W / 2; }; $('zm').onclick = () => zum(-1); $('zp').onclick = () => zum(1);
let arr = null, rx = null; const punto = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
rg.onpointerdown = e => { rg.setPointerCapture(e.pointerId); rx = 1; const b = (e.offsetX + sx) / px; saltar(Math.round(b * 4) / 4); }; rg.onpointermove = e => { if (rx && !son) saltar((e.offsetX + sx) / px); }; rg.onpointerup = rg.onpointercancel = () => rx = null;
function busca(e) { const [x, y0] = punto(e), y = y0 + Math.max(0, Math.min(sy, ALTO - Math.min(VH, ALTO))), f = FILAS.find(q => y >= q.y && y < q.y + q.h); if (!f || f.mas) return {}; const { id, k } = f; if (!tiene(id, k)) return { id, k }; const c = curvaDe(id, k), r = e.pointerType === 'touch' ? 20 : 11, Y = v => f.y + f.h - 6 - aY(k, v) * (f.h - 13), b = (x + sx) / px; let m = null, d = r; if (c.length > 1 || id === sel || f.car) for (const p of c) { const q = Math.hypot(p[0] * px - sx - x, Y(p[1]) - y); if (q < d) { d = q; m = p; } } return { id, k, f, c, b, y, p: m, cerca: Math.abs(Y(valor(c, b, LOG.has(k))) - y) < (e.pointerType === 'touch' ? 15 : 9), val: deY(k, (f.y + f.h - 6 - y) / (f.h - 13)) }; }
const iman = b => { const q = px > 30 ? 4 : 1; return lim(Math.round(b * q) / q, 0, E.len); };
cv.addEventListener('touchstart', e => { if (arr) e.preventDefault(); }, { passive: false }); cv.addEventListener('touchmove', e => { if (arr) e.preventDefault(); }, { passive: false });
cv.onpointerdown = e => { if (e.button) return; const h = busca(e); if (!h.id) return; if (modo !== 'puntos') { sel = h.id; par = h.f?.car ? h.k : 'vol'; const i = E.sec.findLastIndex(z => z[1] <= h.b); if (e.shiftKey && rango) rango = [Math.min(rango[0], Math.floor(h.b)), Math.max(rango[1], Math.floor(h.b) + 1)]; else rango = zona(Math.max(0, i)); if (e.pointerType !== 'touch') { eli = { b: h.b, x: e.clientX }; cv.setPointerCapture(e.pointerId); } pintar(); return ayuda(`${nombre(sel)} en ${nomParte()}. Abajo podés copiarlo, repetirlo o cambiarle el sonido. Arrastrá para elegir un tramo a tu medida.`); } const otra = h.id !== sel || (h.k && h.k !== par); sel = h.id; if (h.f?.car) par = h.k;
  if (h.p && performance.now() - dbl < 350 && dbl) { dbl = 0; borr = performance.now(); if (h.c.length > 1) { antes(); h.c.splice(h.c.indexOf(h.p), 1); cambio(); } return; } dbl = h.p ? performance.now() : 0;
  if (h.p || h.cerca) { antes(); let p = h.p; if (!p) { p = [iman(h.b), valor(h.c, h.b, LOG.has(h.k))]; h.c.push(p); h.c.sort((a, b) => a[0] - b[0]); dbl = performance.now(); } arr = { ...h, p }; cv.setPointerCapture(e.pointerId); mueve(e); }
  if (otra) pintar(); else dibujar(); };
let eli = null; function elige(e) { if (Math.abs(e.clientX - eli.x) < 5 && !eli.mov) return; eli.mov = true; const p = px > 60 ? .25 : px > 25 ? .5 : 1, b = (punto(e)[0] + sx) / px, [a, z] = [Math.min(b, eli.b), Math.max(b, eli.b)]; rango = [lim(Math.floor(a / p) * p, 0, E.len - p), lim(Math.ceil(z / p) * p, p, E.len)]; const c = (rango[1] - rango[0]).toString().replace('.', ','); ayuda(`Elegiste ${c} ${c === '1' ? 'compás' : 'compases'}, ${nomParte()}.`); dibujar(); }
let borr = -1e9; cv.ondblclick = e => { if (modo !== 'puntos') return; if (performance.now() - borr < 600) return; const h = busca(e); if (!h.id || h.p || h.cerca || !h.c) return; antes(); h.c.push([iman(h.b), h.val]); h.c.sort((a, b) => a[0] - b[0]); cambio(); };
function mueve(e) { const c = arr.c, j = c.indexOf(arr.p), F = arr.f, y = punto(e)[1] + Math.max(0, Math.min(sy, ALTO - Math.min(VH, ALTO))); if (arr.x0 === undefined) { arr.x0 = e.clientX; arr.y0 = e.clientY; } if (!arr.mov && Math.hypot(e.clientX - arr.x0, e.clientY - arr.y0) < 3) return; arr.mov = true;
  arr.p[0] = lim(iman((punto(e)[0] + sx) / px), c[j - 1]?.[0] ?? 0, c[j + 1]?.[0] ?? E.len); arr.p[1] = deY(arr.k, (F.y + F.h - 6 - y) / (F.h - 13)); const t = $('tip'); t.style.display = 'block'; t.style.left = Math.min(e.clientX + 14, innerWidth - 150) + 'px'; t.style.top = e.clientY - 34 + 'px'; t.textContent = `${PARAM[arr.k][0]}: ${fmt(arr.k, arr.p[1])}`; cambio(false); }
cv.onpointermove = e => { if (eli) return elige(e); if (arr) mueve(e); else if (modo !== 'puntos') cv.style.cursor = 'pointer'; else if (e.pointerType === 'mouse') { const h = busca(e); cv.style.cursor = h.p ? 'grab' : h.cerca ? 'copy' : 'default'; } };
cv.onpointerup = cv.onpointercancel = () => { if (eli) { const m = eli.mov; eli = null; if (m) pintar(); return; } if (!arr) return; if (!arr.mov && hist.length && hist.at(-1) === JSON.stringify(E)) hist.pop(); arr = null; $('tip').style.display = 'none'; cambio(); };
let des, usAntes = ''; const usadasIgual = () => { const f = EDIT.map(k => +usada(sel, k)).join(''), q = f === usAntes; usAntes = f; return q; };
$('pr').oninput = e => { const k = e.target.dataset.k; if (!k) return; if (!des) { antes(); des = cl(E.p[sel].c[k]); } mover(k, +e.target.value, des); }; $('pr').onchange = e => { const q = e.target.dataset.vel; if (q) { antes(); E.p[sel].r[q] = +e.target.value; return cambio(); } des = null; if (abiertos.has(sel) && !usadasIgual()) pintar(); $('des').disabled = !hist.length; }; $('pr').onclick = e => { const k = e.target.dataset?.ver; if (k) { par = k; pintar(); ayuda(PARAM[k][5]); } };
let ag = null; eq.onpointerdown = e => { const w = eq.clientWidth, [m] = puntosEq(w, 128).filter(p => tiene(sel, p[0])).map(p => [p, Math.hypot(p[1] - e.offsetX, p[2] - e.offsetY)]).sort((a, b) => a[1] - b[1]); if (m[1] > 40) return; antes(); ag = { k: m[0][0], d: cl(E.p[sel].c[m[0][0]]) }; par = ag.k; eq.setPointerCapture(e.pointerId); pintar(); };
eq.onpointermove = e => { if (!ag) return; const v = LOG.has(ag.k) ? lim(20 * 1000 ** ((e.offsetX - 8) / (eq.clientWidth - 16)), PARAM[ag.k][1], PARAM[ag.k][2]) : lim((64 - e.offsetY) / 64 * 20, PARAM[ag.k][1], PARAM[ag.k][2]); mover(ag.k, aY(ag.k, v), ag.d); }; eq.onpointerup = eq.onpointercancel = () => { ag = null; pintar(); };
$('fun').onclick = e => { const f = e.target.dataset?.f; if (!f) return; if (f === 'mas') { mas = !mas; return pintar(); } const T = parte(); if (f === 'oir') { if (son) parar(); return tocar(T[0]); } if (['copiar', 'pegar', 'repetir', 'vaciar'].includes(f)) return tijera(f); antes(); if (modo !== 'puntos') par = 'vol';
  if (T && ['entra', 'sale', 'calla'].includes(f)) { const [a, z] = T, c = E.p[sel].c.vol, L = Math.min(8, z - a), n = -40; if (f === 'calla') E.p[sel].c.vol = correr(c, 'vol', -1, T); else { const q = correr(c, 'vol', 0, T), i = q.findIndex(p => p[0] === a) + +(a > 0), en = q.filter(p => p[0] > a && p[0] < z), fin = q.filter(p => p[0] >= z);
      E.p[sel].c.vol = f === 'entra' ? [...q.slice(0, i), [a, n], [a + L, valor(c, a + L - CERCA)], ...en.filter(p => p[0] > a + L), ...fin.filter(p => L < z - a || p !== fin[0])] : [...q.slice(0, i + 1), ...en.filter(p => p[0] < z - L), [z - L, valor(c, z - L + CERCA)], [z, n], ...fin.slice(1)]; } return cambio(); } const c = curvaDe(sel), b = Math.round(actual()), log = LOG.has(par), min = PARAM[par][1];
  if (f === 'plana') E.p[sel].c[par] = [[0, valor(c, actual(), log)]]; else if (f === 'orig') { const f0 = firma(); const { de, v, d, clips, notas } = E.p[sel]; E.p[sel] = { ...(de ? { ...neutro(MEZCLA[de]), de, v } : cl(base.p[sel] ?? neutro())), ...(d ? { d } : {}), ...(clips ? { clips } : {}), ...(notas ? { notas } : {}) }; if (son && f0 !== firma()) saltar(actual()); } else if (f === 'todo') { const f0 = firma(); E = { ...cl(base), ver: E.ver }; filas(); if (son && f0 !== firma()) saltar(actual()); }
  else { const [x, y] = f === 'entra' ? [Math.max(0, b - 8), b] : [b, Math.min(E.len, b + 8)], v = valor(c, b, log), pre = c.filter(p => p[0] < x), post = c.filter(p => p[0] > y);
    E.p[sel].c[par] = f === 'entra' ? [...pre, ...(x > 0 ? [[x, valor(c, x, log)]] : []), [x, min], [y, v], ...post] : [...pre, [x, v], [y, min], ...post]; }
  cambio(); };
let ibaB = false, movB = false; $('bpm').oninput = e => { if (!movB) { antes(); movB = true; ibaB = !!son; } const p = actual(); if (son) parar(); pos = p; E.bpm = +e.target.value; $('bpmv').textContent = E.bpm; guardar(); dibujar(); }; $('bpm').onchange = () => { if (ibaB) tocar(pos); ibaB = movB = false; $('des').disabled = !hist.length; };
$('tono').onchange = e => { antes(); E.tono = +e.target.value; if (son) saltar(actual()); cambio(); };
$('sc').onclick = () => { antes(); E.sc = !E.sc; cambio(); }; $('des').onclick = () => volver(hist, fut); $('reh').onclick = () => volver(fut, hist);
document.addEventListener('keydown', e => { if (!listo || $('dlg').open) return; if (tecla(e)) return; if (atajo(e)) return; const z = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z'; if (z) { e.preventDefault(); e.shiftKey ? volver(fut, hist) : volver(hist, fut); } else if (e.code === 'Space' && !/BUTTON|SELECT/.test(e.target.tagName)) { e.preventDefault(); $('play').click(); } });
document.addEventListener('pointerover', e => { const h = e.target.closest?.('[data-h]'); ayuda(h?.dataset.h); }); document.addEventListener('focusin', e => { const h = e.target.closest?.('[data-h]'); if (h) ayuda(h.dataset.h); });
$('son').onclick = e => { const { v, g: q } = e.target.dataset; if (v) cambiarSon(sel, v); else if (q === 'pl') { alterna(plegados, sel); pintar(); } else if (q === 'qu') quitar(sel); else if (q === 'tr') quiebre(); else if (q === 'du') duplicar(sel); else if (q === 'to') abrirTeclado(true); else if (q === 'ed') armarGrupo(grupo(sel)); else if (q === 'de') { antes(); const x = sel; sel = grupo(x).ids[0]; borrarGrupo(x); cambio(); } };
$('donde').onchange = e => { const i = +e.target.value; if (i >= 0) rango = zona(i); else if (i === -1) rango = null; pintar(); };
$('modo').onclick = () => { modo = modo === 'puntos' ? 'partes' : 'puntos'; try { localStorage.setItem(CL + '-modo', modo); } catch { } rango = null; pintar(); medir(); ayuda(); };
function quitar(id) { antes(); const n = nombre(id); if (son) for (const x of son.src) if (x.pid === id) try { x.stop(); } catch { } for (const x of E.gr) x.ids = x.ids.filter(i => i !== id); for (const x of [...E.gr]) if (!x.ids.length) borrarGrupo(x.id); if (E.p[id].de) { E.ex = E.ex.filter(i => i !== id); delete E.p[id]; } else E.q.push(id); rango = null; cambio(); ayuda(`Quitaste ${n}. Con Deshacer vuelve.`); }
function sumar(f, v) { antes(); let id = f; if (E.q.includes(f)) E.q = E.q.filter(i => i !== f); else { id = nuevoCanal(); E.ex.push(id); E.p[id] = { ...neutro(MEZCLA[f]), de: f, v, clips: E.p[f]?.clips ? cl(E.p[f].clips) : undefined }; } sel = id; rango = null; cerrar(); cambiarSon(id, v, true); document.querySelector(`.t[data-id="${id}"]`)?.scrollIntoView({ block: 'nearest' }); }
$('sum').onclick = () => { dialogo('¿Qué querés sumar? Entra en un canal nuevo, con su mezcla de partida. Podés cambiar el sonido o quitarlo cuando quieras.', [['Cerrar', cerrar]]); const F = [...new Set(['stab', 'lead', 'coro', 'sub', ...E.q.filter(f => INFO.pistas[f]), ...INFO.orden])].filter(f => sonidos(f).length && (E.q.includes(f) || !['golpes', 'redoble', 'gtr_quiebre'].includes(f)));
  $('dx').innerHTML = '<div class="lib">' + F.map(f => `<b>${NOMBRES[f][0]}${E.q.includes(f) ? ' <i>(quitado)</i>' : ''}</b><div>${sonidos(f).map(([v, n]) => `<button data-s="${f}/${v}">${n}</button>`).join('')}</div>`).join('') + '</div>'; };
$('dx').addEventListener('click', e => { const q = e.target.dataset?.s, x = e.target.dataset?.x; if (q) sumar(...q.split('/')); if (x) { antes(); E.cortes.splice(+x, 1); cambio(); $('sil').click(); } });
$('sil').onclick = () => { const b0 = Math.round(actual() * 4) / 4;
  dialogo(`Un silencio corta todo menos lo que marques. El nuevo empieza en ${hora(b0)}, donde está el cabezal naranja.`, [['Cerrar', cerrar], ['Agregar silencio', () => { const deja = [...$('dx').querySelectorAll('input[value]:checked')].map(i => i.value), a = b0, b = Math.min(E.len, b0 + +$('cl').value); antes(); E.cortes = [...E.cortes.filter(c => c.b <= a || c.a >= b), { a, b, deja, eco: $('ce').checked }].sort((x, y) => x.a - y.a); cerrar(); cambio(); }]]);
  $('dx').innerHTML = E.cortes.map((c, i) => `<p class="co"><span>${hora(c.a)}, ${String(c.b - c.a).replace('.', ',')} compases: ${c.deja.length ? 'solo ' + c.deja.map(f => NOMBRES[f][0]).join(', ') : 'nada suena'}</span><button data-x="${i}">Borrar</button></p>`).join('') + `<label>Dura <select id="cl"><option value=".25">un golpe</option><option value=".5" selected>medio compás</option><option value="1">1 compás</option><option value="2">2 compases</option></select></label><label><input type="checkbox" id="ce" checked>Con eco en lo que queda sonando</label><div class="ch">${[...new Set(ids.map(i => fte(E, i)))].map(f => `<label><input type="checkbox" value="${f}">${NOMBRES[f][0]}</label>`).join('')}</div>`; };
// Elegir que pasa antes de cada drop. Cada toque se escucha en el momento, desde un compas antes del corte
let drop = 72;
function quiebre() {
  const DD = dropsDe(E); if (!DD.length) return dialogo('Esta versión no tiene ningún drop marcado.', [['Cerrar', cerrar]]); if (!DD.includes(drop)) drop = DD[0];
  const x = E.tr[drop], S = INFO.sueltos, B = (k, L) => `<div>${L.map(([v, n]) => `<button data-q="${k}/${v}" aria-pressed="${x[k] === v}">${n}</button>`).join('')}</div>`, de = o => Object.entries(o).map(([v, d]) => [v, d.n]);
  const so = Object.keys(E.p).filter(i => E.p[i].s).map(i => nombre(i));
  dialogo('Antes del drop. Tocá una opción y la escuchás al toque.' + (so.length ? ` Ojo: tenés en Solo ${so.join(', ')}, así que solo vas a escuchar eso. Apagá la S.` : ''), [['Parar', () => { parar(); dibujar(); }], ['Escuchar', () => oirQuiebre()], ['Listo', cerrar]]);
  $('dx').innerHTML = `<div class="lib dos"><div>${dropsDe(E).map((D, i) => `<button data-q="D/${D}" aria-pressed="${D === drop}">Drop ${i + 1} (${hora(D)})</button>`).join('')}</div><b>Transición</b>${B('t', de(TRANS))}<p>${TRANS[x.t].d}</p>${x.t === 'sin' ? '' : `<b>Tambores</b>${B('s', de(S.golpes))}<b>Guitarra</b>${B('g', [['no', 'Apagada'], ...de(S.guitarra)])}`}<b>Redoble previo</b>${B('r', [...de(S.redoble), ['no', 'Sin redoble']])}</div>`;
}
function oirQuiebre() { const T = TRANS[E.tr[drop].t]; if (son) parar(); tocar(Math.max(0, drop - (T.largo || 2) - 1)); }
$('tra').onclick = quiebre;
$('dx').addEventListener('click', e => { const q = e.target.dataset?.q; if (!q) return; const [k, v] = q.split('/'), y = $('dx').firstChild.scrollTop; if (k === 'D') drop = +v; else { antes(); E.tr[drop][k] = v; const f = { t: 'golpes', s: 'golpes', g: 'gtr_quiebre', r: 'redoble' }[k]; E.q = E.q.filter(i => i !== f); cambio(); oirQuiebre(); } quiebre(); $('dx').firstChild.scrollTop = y; });
const borrarGrupo = x => { E.gr = E.gr.filter(q => q.id !== x); delete E.p[x]; abiertos.delete(x); }, nuevoId = () => 'g' + (1 + Math.max(0, ...E.gr.map(x => +x.id.slice(1))));
function ponerGrupo(x, n, L) { for (const q of E.gr) if (q !== x) q.ids = q.ids.filter(i => !L.includes(i)); if (x) Object.assign(x, { n, ids: L }); else { x = { id: nuevoId(), n, ids: L }; E.gr.push(x); E.p[x.id] = neutro(); } for (const q of [...E.gr]) if (!q.ids.length) borrarGrupo(q.id); return x.id; }
function armarGrupo(x) {
  dialogo(x ? 'Editar grupo' : 'Nuevo grupo: elegí qué canales van juntos. Vas a poder ajustarlos a todos a la vez, y cada uno conserva lo suyo.', [...(x ? [] : [['Armar los 4 típicos', () => { antes(); for (const [n, F] of GRUPOS) { const L = ids.filter(i => F.includes(fte(E, i))); if (L.length) sel = ponerGrupo(null, n, L); } cerrar(); cambio(); }]]), ['Cancelar', cerrar], [x ? 'Guardar' : 'Crear grupo', () => { const L = [...$('dx').querySelectorAll('input:checked')].map(i => i.value), n = $('gn').value.trim() || 'Grupo ' + (E.gr.length + 1); if (!L.length) return $('dt').textContent = 'Marcá al menos un canal.'; antes(); sel = ponerGrupo(x, n, L); cerrar(); cambio(); }]]);
  $('dx').innerHTML = `<label>Nombre <input id="gn" maxlength="24" value="${x ? esc(x.n) : ''}" placeholder="Batería"></label><div class="ch">${ids.map(i => { const q = E.gr.find(z => z !== x && z.ids.includes(i)); return `<label><input type="checkbox" value="${i}"${x?.ids.includes(i) ? ' checked' : ''}>${esc(nombre(i))}${q ? ` <i>(en ${esc(q.n)})</i>` : ''}</label>`; }).join('')}</div>`;
}
$('agr').onclick = () => armarGrupo();
// ---------- estructura ----------
let porta = null;
function estructural(f, txt) { const f0 = firma(); antes(); f(); const nv = firma(); cambio(); if (son && nv !== f0) { const s = son; clearTimeout(estructural.t); estructural.t = setTimeout(() => { if (son === s && !grab) saltar(actual()); }, 150); } if (txt) ayuda(txt); }
function tijera(f) {
  const T = parte(); if (!T || sel === 'master' || grupo(sel)) return; const [a, b] = T;
  if (f === 'copiar') { porta = copiarTramo(E, sel, a, b); return ayuda(`Copiaste ${nombre(sel)}, ${nomParte()}. Elegí dónde va y apretá Pegar.`); }
  if (f === 'pegar') { if (!porta) return ayuda('Todavía no copiaste nada.'); if (porta.f !== fte(E, sel)) return ayuda(`Lo copiado es de ${NOMBRES[porta.f][0]}. Se pega en ese mismo sonido, o en un duplicado suyo.`); return estructural(() => { pegarTramo(E, sel, porta, a); rango = [a, Math.min(E.len, a + porta.l)]; }, 'Pegado.'); }
  if (f === 'vaciar') return suelta(sel) ? null : estructural(() => vaciarTramo(E, sel, a, b), `Borraste ese pedazo de ${nombre(sel)}.`);
  if (f === 'repetir') { if (suelta(sel)) return; if (b >= E.len) return ayuda('No hay lugar después: es el final del tema. En Estructura podés alargarlo.'); return estructural(() => { pegarTramo(E, sel, copiarTramo(E, sel, a, b), b); rango = [b, Math.min(E.len, 2 * b - a)]; }, 'Repetido. Apretalo de nuevo para seguir.'); }
}
function atajo(e) {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range' || modo === 'puntos' || !parte()) return false; const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), f = c && k === 'c' ? 'copiar' : c && k === 'v' ? 'pegar' : c && k === 'd' ? 'repetir' : k === 'delete' || k === 'backspace' ? 'vaciar' : null;
  if (!f) return false; e.preventDefault(); tijera(f); return true;
}
// Las partes que se pueden mover: las que empiezan en un compas entero. El quiebre viaja pegado a la subida
const bloques = () => { const L = E.sec.filter(s => Number.isInteger(s[1])); return L.map(([n, a], i) => ({ n, a, b: L[i + 1]?.[1] ?? E.len })); };
function estructura() {
  const L = bloques(), B = (f, i, t, h, no) => `<button data-e="${f}/${i}" aria-label="${h}" title="${h}"${no ? ' disabled' : ''}>${t}</button>`;
  dialogo(`Estructura del tema: ${hora(E.len)} en total. Mové, repetí o borrá partes enteras, con todos sus sonidos y ajustes.`, [['Deshacer', () => { volver(hist, fut); estructura(); }], ['Listo', cerrar]]);
  $('dx').innerHTML = '<div class="lib est">' + L.map((p, i) => `<div><span><b>${esc(p.n)}</b><i>${hora(p.a)}, ${p.b - p.a} compases</i></span>${B('oir', i, 'Oír', 'Escuchar ' + p.n)}${B('sube', i, '↑', 'Mover antes', !i)}${B('baja', i, '↓', 'Mover después', i === L.length - 1)}${B('doble', i, 'Repetir', 'Poner otra igual después')}${B('mitad', i, 'Mitad', 'Dejar solo la primera mitad', p.b - p.a < 4)}${B('borra', i, 'Borrar', 'Borrar esta parte', L.length < 2)}</div>`).join('') + '</div>';
}
function editarEstructura(f, i) {
  const L = bloques(), p = L[i], R = L.map(q => [q.a, q.b]); if (f === 'oir') { if (son) parar(); return tocar(p.a); }
  if (f === 'sube') [R[i - 1], R[i]] = [R[i], R[i - 1]]; if (f === 'baja') [R[i + 1], R[i]] = [R[i], R[i + 1]]; if (f === 'doble') R.splice(i, 0, [...R[i]]); if (f === 'mitad') R[i][1] = p.a + Math.ceil((p.b - p.a) / 2); if (f === 'borra') R.splice(i, 1);
  rango = null; estructural(() => reordenar(E, R)); if (pos >= E.len) pos = 0; medir(); const y = $('dx').firstChild.scrollTop; estructura(); $('dx').firstChild.scrollTop = y;
}
// Doblar un sonido: otro canal igual, encima o corrido
function duplicar(id) {
  const T = parte(), n = nombre(id); let d = 0;
  dialogo(`Duplicar ${n}. Queda en un canal aparte, así lo cambiás sin tocar el original.`, [['Cancelar', cerrar], ['Duplicar', () => { const solo = $('dd')?.checked; cerrar(); let nu; estructural(() => { nu = nuevoCanal(); const p = E.p[nu] = { ...cl(E.p[id]), de: fte(E, id), d: (E.p[id].d || 0) + d, s: false }; p.c.vol = correr(p.c.vol, 'vol', d ? -.06 : 0, null); E.ex.push(nu); const x = grupo(E.gr.find(q => q.ids.includes(id))?.id); if (x) x.ids.push(nu);
    if (solo && T) { const [a, b] = T; if (suelta(id)) { if (a > 0) p.c.vol = correr(p.c.vol, 'vol', -1, [0, a]); if (b < E.len) p.c.vol = correr(p.c.vol, 'vol', -1, [b, E.len]); } else { vaciarTramo(E, nu, 0, a); vaciarTramo(E, nu, b, E.len); } } sel = nu; }); document.querySelector(`.t[data-id="${nu}"]`)?.scrollIntoView({ block: 'nearest' }); ayuda(`Listo: ${n} está doble. Con M y S comparás.`); }]]);
  const L = [[0, 'Encima', 'los dos juntos: más fuerte y más gordo'], [2, 'Doble de golpes', 'el segundo cae 1/8 después'], [1, 'Pegadito', '1/16 después, como un rebote'], [4, 'Un tiempo después', 'rellena los huecos'], [8, 'Medio compás después', 'pregunta y respuesta']];
  $('dx').innerHTML = `<div class="ops">${L.map(([v, t, x], i) => `<label><input type="radio" name="du" value="${v}"${i ? '' : ' checked'}><span>${t} <i>${x}</i></span></label>`).join('')}</div>${T ? `<label><input type="checkbox" id="dd" checked>Solo en ${esc(nomParte())}</label>` : ''}`; $('dx').querySelectorAll('[name=du]').forEach(q => q.onchange = () => { d = +q.value; });
}
// ---------- tocar con el teclado ----------
const FT = [['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP'], ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'], ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash']], LET = ['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM,.-'];
const PENTA = [0, 3, 5, 7, 10], NOTA = ['Do', 'Do#', 'Re', 'Mib', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'Sib', 'Si']; let teclado = false, ban = 'bateria', pctx, psal, bajas = new Map(), grab = null, cuant = 16, volP = .9, pbuf = new Map();
// Que hace cada tecla. En los instrumentos con notas, las tres filas son tres octavas de una escala que siempre combina con el tema
function mapaTeclas() {
  const m = {}, P = INFO.pads, S = INFO.sueltos, b = P[ban]; const pon = (f, i, x) => { if (x) m[FT[f][i]] = x; };
  if (b?.raiz) { const bajo = ban === 'bajo', base = bajo ? 26 : 50; for (let f = 0; f < 3; f++) for (let i = 0; i < 10; i++) { const o = (2 - f) * (bajo ? 0 : 1) + (bajo ? 2 - f : 0), n = base + 12 * o + 12 * Math.floor(i / 5) + PENTA[i % 5], r = b.raiz.reduce((a, q) => Math.abs(q - n) < Math.abs(a - n) ? q : a); pon(f, i, { v: ban, p: b.raiz.indexOf(r), st: n - r, t: NOTA[(n + E.tono + 120) % 12], largo: true }); } }
  else if (ban === 'bateria') b.s.forEach((t, i) => pon(1 + (i / 10 | 0), i % 10, { v: ban, p: i, st: 0, t }));
  else if (ban === 'epicos') Object.entries(S.golpes).forEach(([v, d], j) => [0, 2, 3, 4].forEach((p, i) => { const q = j * 4 + i; pon(q / 10 | 0, q % 10, { v: 'golpes/' + v, p, st: 0, t: d.n.split(' ')[0] + ' ' + ['suave', 'fuerte', 'pam', 'boom'][i] }); }));
  if (ban === 'epicos') Object.entries(S.redoble).forEach(([v, d], j) => [0, 1, 2].forEach((p, i) => { const q = j * 3 + i; pon(2, q, { v: 'redoble/' + v, p, st: 0, t: d.n.split(' ')[0] + ' ' + (i + 1) }); }));
  if (['voz', 'guitarra'].includes(ban)) b.s.forEach((t, i) => pon(1, i, { v: ban, p: i, st: 0, t, largo: true }));
  return m;
}
const datosPad = x => { const [a, z] = x.v.split('/'), d = z ? INFO.sueltos[a][z] : INFO.pads[a], t = Array.isArray(d.idx) ? '' : '_' + E.tono; return { d, ruta: `${z ? 's' : 'p'}-${a}${z ? '-' + z : ''}${t}.mp3`, q: (t ? d.idx[E.tono] : d.idx)[x.p], st: x.st + (d.raiz || a === 'golpes' ? E.tono : 0) }; };
function cargarBanco() { const v = ban; pbuf = new Map(); return Promise.all(Object.values(mapaTeclas()).map(x => { const { ruta, q } = datosPad(x); return decodificar(ruta, q).then(b => { if (ban === v) pbuf.set(x.v + x.p, b); }); })).then(() => { if (ban === v && teclado) ayuda('Listo. Tocá con el teclado de la compu, o hacé clic en los pads.'); }).catch(() => ayuda('No se pudo cargar ese banco. Probá de nuevo.')); }
function golpear(code, on) {
  const el = document.querySelector(`[data-tk="${code}"]`); if (!on) { el?.classList.remove('on'); const h = bajas.get(code); if (!h) return; bajas.delete(code); if (h.x.largo && h.s) { h.v.gain.cancelScheduledValues(0); h.v.gain.setTargetAtTime(0, pctx.currentTime, .07); h.s.stop(pctx.currentTime + .6); } if (h.nota) { const l = (performance.now() - h.t) / 1000 / BAR(); if (h.x.largo) h.nota[5] = Math.max(1 / 16, +l.toFixed(3)); guardar(); verTomas(); } return; }
  const x = mapaTeclas()[code]; if (!x || bajas.has(code)) return; el?.classList.add('on'); const h = { x, t: performance.now() }; bajas.set(code, h); const b = pbuf.get(x.v + x.p);
  if (b) { const { d, st } = datosPad(x); pctx.resume(); const s = pctx.createBufferSource(), v = pctx.createGain(); s.buffer = b; s.playbackRate.value = R() * 2 ** (st / 12); v.gain.value = db(d.gan ?? -9) * volP * 1.4; s.connect(v).connect(psal); s.start(0, MP3); Object.assign(h, { s, v }); }
  if (grab && son?.t0) { let q = actual() - (ctx.outputLatency || 0) / BAR(); if (cuant) q = Math.round(q * cuant) / cuant; if (q >= 0 && q < E.len) { h.nota = [+q.toFixed(4), x.v, x.p, x.st, +volP.toFixed(2)]; E.p[grab].notas.push(h.nota); guardar(); verTomas(); } }
}
function verTomas() { verPicos(); dibujar(); const c = $('cg'); if (c && grab) c.textContent = `${E.p[grab].notas.length} golpes`; }
// Las teclas que toca el panel. Devuelve true si la uso
function tecla(e) { if (!teclado || e.ctrlKey || e.metaKey || e.altKey || /SELECT|TEXTAREA/.test(e.target.tagName) || !FT.some(f => f.includes(e.code))) return false; e.preventDefault(); if (!e.repeat) golpear(e.code, true); return true; }
document.addEventListener('keyup', e => { if (teclado) golpear(e.code, false); }); addEventListener('blur', () => { for (const c of [...bajas.keys()]) golpear(c, false); });
function pintarTeclado() {
  const m = mapaTeclas(), BN = [['bateria', 'Batería'], ['epicos', 'Golpes épicos'], ['voz', 'Voz'], ['guitarra', 'Guitarra'], ...Object.entries(INFO.pads).filter(([, d]) => d.raiz).map(([k, d]) => [k, d.n])], t = E.p[sel]?.notas ? sel : null;
  $('toc').innerHTML = `<div class="ban">${BN.map(([k, n]) => `<button data-b="${k}" aria-pressed="${k === ban}">${n}</button>`).join('')}<span class="sp"></span><button data-b="x">Cerrar</button></div><div class="tk">${FT.map((f, i) => `<div>${f.map((c, j) => `<button data-tk="${c}"${m[c] ? '' : ' disabled'}><b>${LET[i][j]}</b><span>${m[c]?.t ?? ''}</span></button>`).join('')}</div>`).join('')}</div>
  <div class="gr2"><button data-b="g" class="rec" aria-pressed="${!!grab}">${grab ? 'Parar de grabar' : 'Grabar'}</button><span id="cg">${t ? 'Se suma a ' + esc(nombre(t)) : 'Graba en un canal nuevo'}</span><label>Acomodar a <select id="cu"><option value="16">1/16</option><option value="8">1/8</option><option value="4">1/4</option><option value="12">tresillos</option><option value="0">nada, tal cual toco</option></select></label><label>Fuerza <input id="vp" type="range" min=".2" max="1" step=".05" value="${volP}"></label></div>`; $('cu').value = cuant;
}
function abrirTeclado(si) { teclado = si; $('toc').hidden = !si; $('det').hidden = si; $('tec').setAttribute('aria-pressed', si); if (!si && grab) grabar(); if (si) { if (!pctx) { pctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); psal = pctx.createGain(); const l = pctx.createDynamicsCompressor(); l.threshold.value = -6; l.ratio.value = 12; psal.connect(l).connect(pctx.destination); } pintarTeclado(); ayuda('Cargando los sonidos…'); cargarBanco(); } medir(); }
function grabar() {
  if (grab) { const id = grab; grab = null; for (const c of [...bajas.keys()]) golpear(c, false); if (!E.p[id].notas.length) { E.ex = E.ex.filter(i => i !== id); delete E.p[id]; hist.pop(); ayuda('No tocaste nada, así que no quedó ningún canal.'); } else { E.p[id].notas.sort((a, b) => a[0] - b[0]); ayuda(`Quedó grabado en ${nombre(id)}. Volvé a darle Reproducir para escucharlo con el tema.`); } const iba = !!son; if (iba) parar(); cambio(); return pintarTeclado(); }
  antes(); if (!E.p[sel]?.notas) { const id = nuevoCanal(); E.ex.push(id); E.p[id] = { ...neutro(MEZCLA.toma), de: 'toma', v: 'orig', notas: [], d: 0 }; for (const k in PARAM) E.p[id].c[k] ??= [[0, PARAM[k][3]]]; sel = id; } grab = sel; cambio(); pintarTeclado(); if (!son) tocar(pos); document.querySelector(`.t[data-id="${sel}"]`)?.scrollIntoView({ block: 'nearest' }); ayuda('Grabando. Tocá encima del tema.');
}
// ---------- versiones ----------
let VERS = {}, bd = null, lista = []; const nomVer = v => VERS[v]?.n ?? lista.find(x => x.id === v)?.n ?? v, LV = CL + '-ver-';
async function leerLista() { try { const s = await bd.doc('mezcla/versiones').get(); if (s.exists) { lista = JSON.parse(s.data().json); titulo(); } } catch { } }
const titulo = () => { $('ver').textContent = 'Versión: ' + nomVer(E.ver); };
async function leerVer(v) { let a, b; try { a = JSON.parse(localStorage.getItem(LV + v)); } catch { } try { const s = await bd?.doc('mezcla/ver-' + v).get(); if (s?.exists) b = JSON.parse(s.data().json); } catch { } return valido(b) && !((a?.t || 0) > (b.t || 0)) ? b : valido(a) ? a : null; }
async function guardarVer() { const j = JSON.stringify(E); try { localStorage.setItem(LV + E.ver, j); } catch { } try { await bd?.doc('mezcla/ver-' + E.ver).set({ json: j, t: Date.now() }); } catch { } }
async function abrirVer(v, cero) { if (grab) grabar(); if (son) parar(); $('dt').textContent = 'Abriendo…'; await guardarVer(); const x = (!cero && await leerVer(v)) || (VERS[v] && cl(VERS[v].e)); if (!x) return dialogo('No se pudo abrir esa versión. Probá de nuevo.', [['Cerrar', cerrar]]); if (cero) antes(); else { hist = []; fut = []; }
  E = completar(cl(x), INFO); E.ver = v; base = completar(cl(VERS[v]?.e ?? x), INFO); rango = null; pos = 0; cerrar(); cambio(); medir(); if (teclado) pintarTeclado(); ayuda(`Abriste ${nomVer(v)}. Lo que tenías quedó guardado en su versión.`); }
function versiones() {
  dialogo('Cada versión se guarda sola y por separado: podés tocar una sin romper las otras.', [['Guardar como nueva', () => { dialogo('¿Cómo se llama?', [['Cancelar', versiones], ['Guardar', async () => { const n = $('gn').value.trim(); if (!n) return; await guardarVer(); const id = 'm' + Date.now().toString(36); lista.push({ id, n }); E.ver = id; try { await bd?.doc('mezcla/versiones').set({ json: JSON.stringify(lista), t: Date.now() }); } catch { } await guardarVer(); cerrar(); cambio(); ayuda(`Guardada como ${n}. De acá en más estás tocando esa.`); }]]); $('dx').innerHTML = '<label>Nombre <input id="gn" maxlength="30"></label>'; $('gn').focus(); }], ['Cerrar', cerrar]]);
  $('dx').innerHTML = '<div class="lib vers">' + [...Object.entries(VERS).map(([id, x]) => ({ id, ...x })), ...lista].map(x => `<div><button data-ver-id="${x.id}" aria-pressed="${E.ver === x.id}">${esc(x.n)}</button><i>${esc(x.d ?? 'Tuya')}</i>${x.e && E.ver === x.id ? `<button data-cero="${x.id}">Volver a como estaba</button>` : ''}</div>`).join('') + '</div>';
}
function iniciarPanel() {
  $('tec').onclick = () => abrirTeclado(!teclado); $('est').onclick = estructura; $('ver').onclick = versiones;
  $('dx').addEventListener('click', e => { const q = e.target.dataset; if (q.e) { const [f, i] = q.e.split('/'); editarEstructura(f, +i); } if (q.verId && q.verId !== E.ver) abrirVer(q.verId); if (q.cero) abrirVer(q.cero, true); });
  $('toc').addEventListener('pointerdown', e => { const k = e.target.closest('[data-tk]'); if (k) { e.preventDefault(); golpear(k.dataset.tk, true); const f = () => { golpear(k.dataset.tk, false); removeEventListener('pointerup', f); removeEventListener('pointercancel', f); }; addEventListener('pointerup', f); addEventListener('pointercancel', f); } });
  $('toc').addEventListener('click', e => { const b = e.target.dataset?.b; if (!b) return; if (b === 'x') abrirTeclado(false); else if (b === 'g') { grabar(); $('play').focus(); } else { ban = b; pintarTeclado(); ayuda('Cargando los sonidos…'); cargarBanco(); } });
  $('toc').addEventListener('change', e => { if (e.target.id === 'cu') { cuant = +e.target.value; e.target.blur(); } }); $('toc').addEventListener('input', e => { if (e.target.id === 'vp') volP = +e.target.value; });
  $('son').addEventListener('change', e => { if (e.target.dataset.d !== undefined) { const v = +e.target.value; estructural(() => { E.p[sel].d = v; }); } });
}
function dialogo(t, bot, prog) { $('dt').textContent = t; $('dx').innerHTML = ''; $('dp').hidden = prog === undefined; $('dp').value = prog || 0; $('db').replaceChildren(...bot.map(([n, f]) => { const b = document.createElement('button'); b.textContent = n; b.onclick = f; return b; })); if (!$('dlg').open) $('dlg').showModal(); }
const cerrar = () => $('dlg').close();
$('cop').onclick = async () => { const o = { bpm: E.bpm, tono: E.tono, sc: E.sc, quitados: E.q, version: E.ver, largo: E.len, partes: E.sec, agregados: E.ex.map(i => i + '=' + E.p[i].de), silencios: E.cortes, antesDelDrop: E.tr, grupos: E.gr, p: {} }; for (const id of TODAS()) { const d = {}; for (const k of EDIT) if (JSON.stringify(E.p[id].c[k]) !== JSON.stringify((base.p[id] ?? neutro(MEZCLA[E.p[id].de])).c[k])) d[k] = E.p[id].c[k].map(p => p.map(v => +v.toFixed(2))); if (E.p[id].m) d.silenciada = true; for (const k of ['clips', 'notas', 'd']) if (E.p[id][k]) d[k] = E.p[id][k]; if (opciones(id).length) d.sonido = E.p[id].v; if (JSON.stringify(E.p[id].r) !== JSON.stringify(VEL)) d.velocidades = E.p[id].r; if (Object.keys(d).length) o.p[id] = d; }
  try { await navigator.clipboard.writeText('Ajustes de la Mesa Deléctrico (solo lo que cambié):\n' + JSON.stringify(o)); ayuda('Copiado. Pegalo en el chat con Claude.'); } catch { ayuda('El navegador no dejó copiar. Probá de nuevo.'); } };
async function mp3(L, Rr, av) { const enc = new lamejs.Mp3Encoder(2, SR, 320), n = 1152 * 40, out = [], c = (D, i) => { const s = D.subarray(i, i + n), o = new Int16Array(s.length); for (let j = 0; j < s.length; j++) o[j] = lim(s[j], -1, 1) * 32767; return o; }; for (let i = 0; i < L.length; i += n) { const b = enc.encodeBuffer(c(L, i), c(Rr, i)); if (b.length) out.push(new Uint8Array(b)); if (i / n % 4 < 1) { av(i / L.length); await new Promise(r => setTimeout(r)); } } const f = enc.flush(); if (f.length) out.push(new Uint8Array(f)); return new Blob(out, { type: 'audio/mpeg' }); }
$('exp').onclick = async () => { const d = await Promise.race([window.claude?.use?.('downloads') ?? null, new Promise(r => setTimeout(r, 4000, null))]); if (!d) return dialogo('La descarga no está disponible en esta vista. Usá "Copiar ajustes" y pegáselos a Claude para que te arme el archivo.', [['Cerrar', cerrar]]); if (son) parar(); let no = false;
  dialogo('Armando el tema con tu mezcla. Tarda un par de minutos; dejá esta pestaña abierta.', [['Cancelar', () => { no = true; cerrar(); }]], 0);
  try { const av = (a, b) => v => { if (no) throw 0; $('dp').value = a + v * b; }, foto = cl(E), [L, Q] = await exportar(INFO, foto, 0, foto.len + 2, av(0, .75)); const bl = await mp3(L, Q, av(.75, .25)); const sv = () => d.save({ filename: `Delectrico ${nomVer(foto.ver)} ${foto.bpm} BPM.mp3`, data: bl }).then(cerrar, e => dialogo(e.code === 'declined' ? 'No se guardó.' : 'No se pudo guardar: ' + (e.message || e.code), [['Reintentar', sv], ['Cerrar', cerrar]])); dialogo('Listo.', [['Guardar MP3', sv], ['Cerrar', cerrar]]); }
  catch (e) { if (!no) dialogo('Falló la exportación: ' + (e.message || e) + '. Usá "Copiar ajustes" y pegáselos a Claude.', [['Cerrar', cerrar]]); } };

iniciarPanel();
(async () => {
  try { const r = await fetch('pistas.json', { cache: 'no-cache' }); if (!r.ok) throw Error(r.status); INFO = await r.json(); CARPETA = INFO.carpeta ?? CARPETA; VERS = await (await fetch('versiones.json', { cache: 'no-cache' })).json(); } catch (e) { $('play').textContent = 'Sin audio'; ayuda('No se pudo cargar la mesa. Recargá la página.'); return; }
  ids = INFO.orden; const deBase = () => { base = completar(cl(VERS[E.ver]?.e ?? E), INFO); }; E = completar(cl(VERS.oficial.e), INFO); try { modo = localStorage.getItem(CL + '-modo') === 'puntos' ? 'puntos' : 'partes'; } catch { } let loc; try { loc = JSON.parse(localStorage.getItem(CL)); } catch { } if (valido(loc)) E = completar(loc, INFO); deBase(); inicio();
  try { const d = await window.claude?.use?.('db'); if (!d) return; bd = d; leerLista(); const doc = d.doc('mezcla/actual'), s = await doc.get(); if (s.exists) { const x = JSON.parse(s.data().json); if (valido(x) && x.t > (E.t || 0)) { E = completar(x, INFO); deBase(); filas(); if (son) saltar(actual()); pintar(); } } if (!s.metadata?.fromCache) { nube = doc; if (E.t && (!s.exists || s.data().t < E.t)) subir(); } } catch { }
})();
}
