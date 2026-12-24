{
const $ = id => document.getElementById(id), CL = 'mesa-delectrico-1', SEG = { '-3': 'Si menor (−3)', '-2': 'Do menor (−2)', 0: 'Re menor (original)', 2: 'Mi menor (+2)' };
let INFO, E, ids, sel = 'voz', par = 'vol', zoom = 0, ctx, g, an, son = null, pos = 0, picos = {}, hist = [], fut = [], base, dbl = 0, nube = null, listo = false;
const EDIT = ['vol', 'filtro', 'limpia', 'graves', 'medios', 'agudos', 'comp', 'rev', 'eco', 'bombeo', 'cede'], cl = x => JSON.parse(JSON.stringify(x));
const lim = (v, a, b) => Math.max(a, Math.min(b, v)), fmt = (k, v) => { const u = PARAM[k][4]; if (k === 'vol' && v <= -39.9) return 'silencio'; return u === 'Hz' ? (v >= 1000 ? (v / 1000).toFixed(1).replace('.', ',') + ' kHz' : Math.round(v) + ' Hz') : u === 'dB' ? (v > 0 ? '+' : '') + v.toFixed(1).replace('.', ',') + ' dB' : Math.round(v) + '%'; };
const aY = (k, v) => { const [, a, b] = PARAM[k]; return LOG.has(k) ? Math.log(v / a) / Math.log(b / a) : (v - a) / (b - a); };
const deY = (k, y) => { const [, a, b] = PARAM[k]; y = lim(y, 0, 1); return LOG.has(k) ? a * (b / a) ** y : a + (b - a) * y; };
const curvaDe = id => E.p[id].c[par], tiene = (id, k) => !(id === 'master' && ['rev', 'eco', 'bombeo', 'cede'].includes(k));
const ayuda = t => $('ay').textContent = t || 'Clic sobre la línea para agregar un punto. Arrastralo para moverlo, doble clic para borrarlo.';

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
const valido = x => x && x.v === 1 && ids.every(i => x.p?.[i]) && x.p.master && INFO.tonos.includes(x.tono);
function antes() { hist.push(JSON.stringify(E)); if (hist.length > 80) hist.shift(); fut = []; }
function cambio(todo = true) { guardar(); if (todo) pintar(); else dibujar(); }
function volver(a, b) { if (!a.length) return; const tono = E.tono, bpm = E.bpm; b.push(JSON.stringify(E)); E = JSON.parse(a.pop()); if (son && (E.tono !== tono || E.bpm !== bpm)) saltar(pos); cambio(); }

// ---------- sonar en vivo ----------
const R = () => E.bpm / INFO.bpm, BAR = () => 240 / E.bpm;
function crear() {
  ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: SR, latencyHint: 'playback' }); an = ctx.createAnalyser(); an.fftSize = 2048; an.connect(ctx.destination); g = grafo(ctx, INFO, ids, an);
}
async function tocar(desde) {
  if (!ctx) crear(); ctx.resume(); const mio = son = { fin: false, src: [], blo: new Set(), esperando: true }; pos = lim(desde, 0, INFO.compases - .1);
  $('play').textContent = 'Cargando'; const k = Math.floor(pos / BLOQUE);
  try { const bufs = await traer(INFO, E.tono, k); if (mio.fin) return;
    const t0 = ctx.currentTime + .12; Object.assign(mio, { t0, b0: pos, esperando: false, ult: t0, gi: INFO.golpes.findIndex(q => q / 4 >= pos - .001) }); if (mio.gi < 0) mio.gi = 1e9;
    aplicar(g, E, INFO, ctx.currentTime, pos, true); mio.src.push(...sonar(g, INFO, bufs, k, t0, pos, R())); mio.blo.add(k); $('play').textContent = 'Pausa';
    traer(INFO, E.tono, Math.min(k + 1, INFO.compases / BLOQUE - 1)).catch(() => { }); tic();
  } catch (e) { parar(); ayuda(e.message + '. Probá de nuevo.'); }
}
function parar() { if (son) { son.fin = true; if (son.t0) pos = actual(); for (const s of son.src) try { s.stop(); } catch { } } son = null; $('play').textContent = 'Reproducir';
  if (g) for (const id in g.tr) { g.tr[id].du.gain.cancelScheduledValues(0); g.tr[id].du.gain.setTargetAtTime(1, ctx.currentTime, .01); } }
function saltar(b) { const iba = !!son; if (iba) parar(); pos = lim(b, 0, INFO.compases - .1); if (iba) tocar(pos); else dibujar(); }
const actual = () => son && son.t0 ? Math.max(son.b0, son.b0 + (ctx.currentTime - son.t0) / BAR()) : pos;
function tic() {
  if (!son || son.esperando) return; const s = son, hasta = ctx.currentTime + (document.hidden ? 1.6 : .18), bEn = t => s.b0 + (t - s.t0) / BAR();
  for (s.ult = Math.max(s.ult, ctx.currentTime); s.ult < hasta; s.ult += .02) aplicar(g, E, INFO, s.ult, bEn(s.ult));
  while (INFO.golpes[s.gi] !== undefined && s.t0 + (INFO.golpes[s.gi] / 4 - s.b0) * BAR() < hasta) { const q = INFO.golpes[s.gi++] / 4, t = s.t0 + (q - s.b0) * BAR(); if (t > ctx.currentTime - .02) bombear(g, E, Math.max(t, ctx.currentTime), q, R()); }
  const k = Math.floor(actual() / BLOQUE) + 1;
  if (k * BLOQUE < INFO.compases && !s.blo.has(k)) { s.blo.add(k); traer(INFO, E.tono, k).then(b => { if (s.fin) return; s.src = s.src.slice(-40); s.src.push(...sonar(g, INFO, b, k, s.t0, s.b0, R())); if ((k + 1) * BLOQUE < INFO.compases) traer(INFO, E.tono, k + 1).catch(() => { }); }).catch(e => { ayuda(e.message); s.blo.delete(k); }); }
  if (actual() >= INFO.compases) { parar(); pos = 0; dibujar(); }
}
setInterval(tic, 45);

// ---------- dibujo ----------
const cv = $('cv'), rg = $('regla'), eq = $('eq'), alto = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--h'));
let W = 600, px = 4, H = 52, sx = 0;
function medir() { H = alto(); W = $('lin').clientWidth; px = W / INFO.compases * 2 ** zoom; $('esp').style.width = px * INFO.compases + 'px'; $('esp').style.height = H * (ids.length + 1) + 'px'; sx = $('lin').scrollLeft; dibujar(); }
function lienzo(c, w, h) { const d = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); c.style.width = w + 'px'; c.style.height = h + 'px'; } const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); return x; }
let pedido = 0; function dibujar() { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; dibujarYa(); }); }
const TODAS = () => [...ids, 'master'];
function dibujarYa() {
  const T = TODAS(), x = lienzo(cv, W, H * T.length), r = lienzo(rg, rg.parentElement.clientWidth - rg.previousElementSibling.offsetWidth, 44), a = sx / px, b = (sx + W) / px, X = q => q * px - sx;
  x.font = r.font = "500 14px 'Barlow Semi Condensed',sans-serif"; const paso = px > 30 ? 1 : px > 9 ? 4 : px > 4.4 ? 8 : 16;
  INFO.secciones.forEach(([n, s], i) => { const f = INFO.secciones[i + 1]?.[1] ?? INFO.compases, drop = n.startsWith('Drop'); r.fillStyle = drop ? '#4a2c1b' : i % 2 ? '#23282b' : '#1d2022'; r.fillRect(X(s), 0, (f - s) * px, 26);
    r.save(); r.beginPath(); r.rect(X(s), 0, (f - s) * px - 3, 26); r.clip(); r.fillStyle = '#eef1f1'; r.fillText(n, Math.max(X(s), 0) + 5, 18); r.restore();
    if (drop) { x.fillStyle = '#ff8b450f'; x.fillRect(X(s), 0, (f - s) * px, H * T.length); } });
  r.fillStyle = '#a3adb1'; r.font = "13px 'Barlow Semi Condensed',sans-serif";
  for (let q = Math.floor(a / paso) * paso; q < b; q += paso) { x.fillStyle = q % 8 ? '#1f2325' : '#2c3235'; x.fillRect(X(q), 0, 1, H * T.length); const s = q * BAR(); if (paso > 1 || q % 2 === 0) r.fillText(`${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`, X(q) + 3, 40); }
  T.forEach((id, i) => { const y = i * H, P = picos[id], cal = E.p[id].m; if (id === sel) { x.fillStyle = '#3fd0dc12'; x.fillRect(0, y, W, H); }
    if (P) { x.fillStyle = cal ? '#30363a' : '#56636a'; for (let p = 0; p < W; p++) { const i0 = Math.floor((p + sx) / px * 16), i1 = Math.max(i0 + 1, Math.floor((p + 1 + sx) / px * 16)); let m = 0; for (let j = i0; j < i1; j++) m = Math.max(m, P[j] || 0); if (m) { const h = m * (H - 10) * .5; x.fillRect(p, y + H / 2 - h, 1, 2 * h); } } }
    x.fillStyle = '#363c40'; x.fillRect(0, y + H - 1, W, 1); if (!tiene(id, par)) return;
    const c = curvaDe(id), Y = v => y + H - 6 - aY(par, v) * (H - 13); x.strokeStyle = cal ? '#5b6a6d' : '#3fd0dc'; x.lineWidth = id === sel ? 2.2 : 1.5; x.beginPath(); x.moveTo(0, Y(valor(c, a, LOG.has(par))));
    for (const [q, v] of c) if (q > a && q < b) x.lineTo(X(q), Y(v)); x.lineTo(W, Y(valor(c, b, LOG.has(par)))); x.stroke();
    if (c.length > 1 || id === sel) for (const p of c) { const [q, v] = p; if (X(q) < -6 || X(q) > W + 6) continue; x.beginPath(); x.arc(X(q), Y(v), p === arr?.p ? 6 : id === sel ? 4.5 : 3, 0, 7); x.fillStyle = p === arr?.p ? '#ff8b45' : '#141617'; x.fill(); x.stroke(); } });
  cabezal(); dibEq();
}
function cabezal() { const b = actual(), s = b * BAR(), n = INFO.secciones.filter(z => z[1] <= b + .001).pop(); $('cab_').style.transform = `translateX(${b * px}px)`; const t = `${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`; const el = $('pos'); if (el.dataset.t !== t + n[0]) { el.dataset.t = t + n[0]; el.innerHTML = '<b></b> '; el.firstChild.textContent = t; el.append(n[0]); } }
const FQ = Float32Array.from({ length: 120 }, (_, i) => 20 * 1000 ** (i / 119)), fx = f => Math.log(f / 20) / Math.log(1000); let oc, nd;
const PUN = [['limpia', 0], ['graves', 90], ['medios', 1300], ['agudos', 8000], ['filtro', 0]];
const enPos = k => valor(E.p[sel].c[k], actual(), LOG.has(k));
function puntosEq(w, h) { return PUN.map(([k, f]) => f ? [k, fx(f) * w, h / 2 - enPos(k) / 20 * h / 2] : [k, fx(enPos(k)) * (w - 16) + 8, h / 2]); }
function dibEq() {
  const w = eq.clientWidth, h = 128, x = lienzo(eq, w, h); eq.style.width = '100%'; oc ??= new OfflineAudioContext(1, 1, SR); nd ??= Object.fromEntries(PUN.map(([k]) => [k, oc.createBiquadFilter()]));
  const cfg = { limpia: ['highpass', enPos('limpia'), 0], graves: ['lowshelf', 130], medios: ['peaking', 1300, .8], agudos: ['highshelf', 6000], filtro: ['lowpass', enPos('filtro'), 1] }, tot = new Float32Array(120), m = new Float32Array(120), f = new Float32Array(120);
  for (const k in cfg) { const n = nd[k]; n.type = cfg[k][0]; n.frequency.value = cfg[k][1]; n.Q.value = cfg[k][2] ?? .7; if (['graves', 'medios', 'agudos'].includes(k)) n.gain.value = enPos(k); n.getFrequencyResponse(FQ, m, f); for (let i = 0; i < 120; i++) tot[i] += 20 * Math.log10(m[i] + 1e-5) * (k === 'filtro' ? 2 : 1); }
  x.font = "13px 'Barlow Semi Condensed',sans-serif"; x.fillStyle = '#7f8a8e'; for (const [q, t] of [[60, '60'], [250, '250'], [1000, '1k'], [4000, '4k'], [12000, '12k']]) { x.fillStyle = '#262b2e'; x.fillRect(fx(q) * w, 0, 1, h); x.fillStyle = '#a3adb1'; x.fillText(t, fx(q) * w + 3, h - 5); } x.fillStyle = '#363c40'; x.fillRect(0, h / 2, w, 1);
  x.strokeStyle = '#3fd0dc'; x.lineWidth = 2; x.beginPath(); tot.forEach((v, i) => { const y = h / 2 - lim(v, -21, 21) / 20 * h / 2; i ? x.lineTo(i / 119 * w, y) : x.moveTo(0, y); }); x.stroke();
  for (const [k, a, b] of puntosEq(w, h)) { x.beginPath(); x.arc(a, b, 6, 0, 7); x.fillStyle = k === par ? '#ff8b45' : '#eef1f1'; x.fill(); }
}
function cuadro() { if (INFO) { cabezal(); if (son && !son.esperando) { valoresVivos(); if (an) { const d = new Float32Array(1024); an.getFloatTimeDomainData(d); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); $('med').firstChild.style.width = lim(100 + 20 * Math.log10(m + 1e-6) * 2.2, 0, 100) + '%'; }
  if (zoom > 0 && !arr) { const X = actual() * px - $('lin').scrollLeft; if (X > W * .85 || X < 0) $('lin').scrollLeft = actual() * px - W * .15; } } } requestAnimationFrame(cuadro); }
let ulV = 0; function valoresVivos() { const n = performance.now(); if (n - ulV < 120) return; ulV = n; let mov = false; for (const k of EDIT) if (tiene(sel, k) && E.p[sel].c[k].length > 1) { mov = true; const i = $('p-' + k); if (document.activeElement !== i) i.value = aY(k, enPos(k)); $('o-' + k).textContent = fmt(k, enPos(k)); } if (mov) dibEq(); }

// ---------- panel ----------
function pintar() {
  $('cab').innerHTML = TODAS().map(id => `<div class="t${id === sel ? ' on' : ''}" data-id="${id}"><span>${NOMBRES[id][0]}</span>${id === 'master' ? '' : `<button class="m" aria-pressed="${E.p[id].m}" aria-label="Silenciar ${NOMBRES[id][0]}" data-h="Silenciar este sonido.">M</button><button class="s" aria-pressed="${E.p[id].s}" aria-label="Escuchar solo ${NOMBRES[id][0]}" data-h="Escuchar solo este sonido.">S</button>`}</div>`).join('');
  $('par').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === par)); $('bpm').value = E.bpm; $('bpmv').textContent = E.bpm; $('tono').value = E.tono; $('sc').setAttribute('aria-pressed', E.sc); $('sc').textContent = 'Sidechain ' + (E.sc ? 'sí' : 'no'); $('des').disabled = !hist.length; $('reh').disabled = !fut.length;
  $('nom').textContent = NOMBRES[sel][0]; $('que').textContent = NOMBRES[sel][1];
  $('pr').innerHTML = EDIT.filter(k => tiene(sel, k)).map(k => `<div class="k" data-h="${PARAM[k][5]}"><label for="p-${k}">${PARAM[k][0]}${E.p[sel].c[k].length > 1 ? `<button data-ver="${k}">curva</button>` : ''}</label><output id="o-${k}">${fmt(k, enPos(k))}</output><input id="p-${k}" data-k="${k}" type="range" min="0" max="1" step="0.005" value="${aY(k, enPos(k))}"></div>`).join('');
  const n = PARAM[par][0]; $('fun').innerHTML = `<button data-f="entra" data-h="Agrega una subida de 8 compases (unos 15 segundos) que termina donde está el cabezal naranja.">Entrada gradual</button><button data-f="sale" data-h="Agrega una bajada de 8 compases que empieza donde está el cabezal naranja.">Salida gradual</button><button data-f="plana" data-h="Borra los puntos de esta curva y deja un valor fijo.">Aplanar: ${n}</button><button data-f="orig" data-h="Vuelve este sonido a como estaba al principio.">Restaurar sonido</button><button data-f="todo" data-h="Vuelve toda la mesa a la mezcla de partida. Se puede deshacer.">Restaurar todo</button>`; dibujar();
}
function mover(k, y, desde) { const act = aY(k, valor(desde, actual(), LOG.has(k))), d = y - act; E.p[sel].c[k] = desde.map(([b, v]) => [b, deY(k, aY(k, v) + d)]); const i = $('p-' + k); if (i && document.activeElement !== i) i.value = y; $('o-' + k).textContent = fmt(k, enPos(k)); cambio(false); }

function inicio() {
  picos = Object.fromEntries(ids.map(i => [i, Uint8Array.from(INFO.pistas[i].picos, c => c.charCodeAt(0) - 48)])); for (const i of ids) picos[i] = Float32Array.from(picos[i], v => v / 61);
  $('par').innerHTML += EDIT.map(k => `<button data-k="${k}" data-h="${PARAM[k][5]}">${PARAM[k][0]}</button>`).join(''); $('tono').innerHTML = [...INFO.tonos].sort((a, b) => a - b).map(t => `<option value="${t}">${SEG[t] ?? t}</option>`).join('');
  $('play').disabled = false; $('play').textContent = 'Reproducir'; listo = true; pintar(); medir(); ayuda(); new ResizeObserver(medir).observe($('lin')); requestAnimationFrame(cuadro);
}

// ---------- eventos ----------
$('play').onclick = () => son ? (parar(), dibujar()) : tocar(pos);
$('par').onclick = e => { const k = e.target.dataset?.k; if (k) { par = k; pintar(); ayuda(PARAM[k][5]); } };
$('cab').onclick = e => { const t = e.target.closest('.t'); if (!t) return; const id = t.dataset.id, b = e.target.closest('button'); if (b) { antes(); const q = b.className; E.p[id][q] = !E.p[id][q]; cambio(); } else { sel = id; if (!tiene(sel, par)) par = 'vol'; pintar(); } };
$('lin').onscroll = () => { sx = $('lin').scrollLeft; dibujar(); };
const zum = d => { const c = actual(); zoom = lim(zoom + d, 0, 5); medir(); $('lin').scrollLeft = c * px - W / 2; }; $('zm').onclick = () => zum(-1); $('zp').onclick = () => zum(1);
let arr = null, rx = null; const punto = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
rg.onpointerdown = e => { rg.setPointerCapture(e.pointerId); rx = 1; const b = (e.offsetX + sx) / px; saltar(Math.round(b * 4) / 4); }; rg.onpointermove = e => { if (rx && !son) saltar((e.offsetX + sx) / px); }; rg.onpointerup = rg.onpointercancel = () => rx = null;
function busca(e) { const [x, y] = punto(e), i = Math.floor(y / H), id = TODAS()[i]; if (!id || !tiene(id, par)) return { id }; const c = curvaDe(id), r = e.pointerType === 'touch' ? 20 : 11, Y = v => i * H + H - 6 - aY(par, v) * (H - 13), b = (x + sx) / px; let m = null, d = r; if (c.length > 1 || id === sel) for (const p of c) { const q = Math.hypot(p[0] * px - sx - x, Y(p[1]) - y); if (q < d) { d = q; m = p; } } return { id, i, c, b, y, p: m, cerca: Math.abs(Y(valor(c, b, LOG.has(par))) - y) < (e.pointerType === 'touch' ? 15 : 9), val: deY(par, (i * H + H - 6 - y) / (H - 13)) }; }
const iman = b => { const q = px > 30 ? 4 : 1; return lim(Math.round(b * q) / q, 0, INFO.compases); };
cv.addEventListener('touchstart', e => { if (arr) e.preventDefault(); }, { passive: false }); cv.addEventListener('touchmove', e => { if (arr) e.preventDefault(); }, { passive: false });
cv.onpointerdown = e => { if (e.button) return; const h = busca(e); if (!h.id) return; const otra = h.id !== sel; sel = h.id;
  if (h.p && performance.now() - dbl < 350 && dbl) { dbl = 0; borr = performance.now(); if (h.c.length > 1) { antes(); h.c.splice(h.c.indexOf(h.p), 1); cambio(); } return; } dbl = h.p ? performance.now() : 0;
  if (h.p || h.cerca) { antes(); let p = h.p; if (!p) { p = [iman(h.b), valor(h.c, h.b, LOG.has(par))]; h.c.push(p); h.c.sort((a, b) => a[0] - b[0]); dbl = performance.now(); } arr = { ...h, p }; cv.setPointerCapture(e.pointerId); mueve(e); }
  if (otra) pintar(); else dibujar(); };
let borr = -1e9; cv.ondblclick = e => { if (performance.now() - borr < 600) return; const h = busca(e); if (!h.id || h.p || h.cerca || !h.c) return; antes(); h.c.push([iman(h.b), h.val]); h.c.sort((a, b) => a[0] - b[0]); cambio(); };
function mueve(e) { const h = busca(e), c = arr.c, j = c.indexOf(arr.p), y = punto(e)[1]; if (arr.x0 === undefined) { arr.x0 = e.clientX; arr.y0 = e.clientY; } if (!arr.mov && Math.hypot(e.clientX - arr.x0, e.clientY - arr.y0) < 3) return; arr.mov = true;
  arr.p[0] = lim(iman((punto(e)[0] + sx) / px), c[j - 1]?.[0] ?? 0, c[j + 1]?.[0] ?? INFO.compases); arr.p[1] = deY(par, (arr.i * H + H - 6 - y) / (H - 13)); const t = $('tip'); t.style.display = 'block'; t.style.left = Math.min(e.clientX + 14, innerWidth - 150) + 'px'; t.style.top = e.clientY - 34 + 'px'; t.textContent = `${PARAM[par][0]}: ${fmt(par, arr.p[1])}`; cambio(false); }
cv.onpointermove = e => { if (arr) mueve(e); else if (e.pointerType === 'mouse') { const h = busca(e); cv.style.cursor = h.p ? 'grab' : h.cerca ? 'copy' : 'default'; } };
cv.onpointerup = cv.onpointercancel = () => { if (!arr) return; if (!arr.mov && hist.length && hist.at(-1) === JSON.stringify(E)) hist.pop(); arr = null; $('tip').style.display = 'none'; cambio(); };
let des; $('pr').addEventListener('pointerdown', e => { if (e.target.dataset.k) { antes(); des = cl(E.p[sel].c[e.target.dataset.k]); } }); $('pr').addEventListener('keydown', e => { if (e.target.dataset.k && e.key.startsWith('Arrow')) { antes(); des = cl(E.p[sel].c[e.target.dataset.k]); } });
$('pr').oninput = e => { const k = e.target.dataset.k; mover(k, +e.target.value, des ?? cl(E.p[sel].c[k])); }; $('pr').onchange = () => { des = null; $('des').disabled = !hist.length; }; $('pr').onclick = e => { const k = e.target.dataset?.ver; if (k) { par = k; pintar(); ayuda(PARAM[k][5]); } };
let ag = null; eq.onpointerdown = e => { const w = eq.clientWidth, [m] = puntosEq(w, 128).filter(p => tiene(sel, p[0])).map(p => [p, Math.hypot(p[1] - e.offsetX, p[2] - e.offsetY)]).sort((a, b) => a[1] - b[1]); if (m[1] > 40) return; antes(); ag = { k: m[0][0], d: cl(E.p[sel].c[m[0][0]]) }; par = ag.k; eq.setPointerCapture(e.pointerId); pintar(); };
eq.onpointermove = e => { if (!ag) return; const v = LOG.has(ag.k) ? lim(20 * 1000 ** ((e.offsetX - 8) / (eq.clientWidth - 16)), PARAM[ag.k][1], PARAM[ag.k][2]) : lim((64 - e.offsetY) / 64 * 20, PARAM[ag.k][1], PARAM[ag.k][2]); mover(ag.k, aY(ag.k, v), ag.d); }; eq.onpointerup = eq.onpointercancel = () => { ag = null; pintar(); };
$('fun').onclick = e => { const f = e.target.dataset?.f; if (!f) return; antes(); const c = curvaDe(sel), b = Math.round(actual()), log = LOG.has(par), min = PARAM[par][1];
  if (f === 'plana') E.p[sel].c[par] = [[0, valor(c, actual(), log)]]; else if (f === 'orig') { E.p[sel] = cl(base.p[sel]); } else if (f === 'todo') { const t = E.tono, m = E.bpm; E = cl(base); if (son && (t !== E.tono || m !== E.bpm)) saltar(actual()); }
  else { const [x, y] = f === 'entra' ? [Math.max(0, b - 8), b] : [b, Math.min(INFO.compases, b + 8)], v = valor(c, b, log), pre = c.filter(p => p[0] < x), post = c.filter(p => p[0] > y);
    E.p[sel].c[par] = f === 'entra' ? [...pre, ...(x > 0 ? [[x, valor(c, x, log)]] : []), [x, min], [y, v], ...post] : [...pre, [x, v], [y, min], ...post]; }
  cambio(); };
let ibaB = false, movB = false; $('bpm').oninput = e => { if (!movB) { antes(); movB = true; ibaB = !!son; } const p = actual(); if (son) parar(); pos = p; E.bpm = +e.target.value; $('bpmv').textContent = E.bpm; guardar(); dibujar(); }; $('bpm').onchange = () => { if (ibaB) tocar(pos); ibaB = movB = false; $('des').disabled = !hist.length; };
$('tono').onchange = e => { antes(); E.tono = +e.target.value; for (const k of cache.keys()) if (k !== 'ritmo' && !k.startsWith('ritmo_') && !k.startsWith('t' + E.tono + '_')) cache.delete(k); if (son) saltar(actual()); cambio(); };
$('sc').onclick = () => { antes(); E.sc = !E.sc; cambio(); }; $('des').onclick = () => volver(hist, fut); $('reh').onclick = () => volver(fut, hist);
document.addEventListener('keydown', e => { if (!listo || $('dlg').open) return; const z = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z'; if (z) { e.preventDefault(); e.shiftKey ? volver(fut, hist) : volver(hist, fut); } else if (e.code === 'Space' && !/BUTTON|SELECT/.test(e.target.tagName)) { e.preventDefault(); $('play').click(); } });
document.addEventListener('pointerover', e => { const h = e.target.closest?.('[data-h]'); ayuda(h?.dataset.h); }); document.addEventListener('focusin', e => { const h = e.target.closest?.('[data-h]'); if (h) ayuda(h.dataset.h); });
function dialogo(t, bot, prog) { $('dt').textContent = t; $('dp').hidden = prog === undefined; $('dp').value = prog || 0; $('db').replaceChildren(...bot.map(([n, f]) => { const b = document.createElement('button'); b.textContent = n; b.onclick = f; return b; })); if (!$('dlg').open) $('dlg').showModal(); }
const cerrar = () => $('dlg').close();
$('cop').onclick = async () => { const o = { bpm: E.bpm, tono: E.tono, sc: E.sc, p: {} }; for (const id of TODAS()) { const d = {}; for (const k of EDIT) if (JSON.stringify(E.p[id].c[k]) !== JSON.stringify(base.p[id].c[k])) d[k] = E.p[id].c[k].map(p => p.map(v => +v.toFixed(2))); if (E.p[id].m) d.silenciada = true; if (Object.keys(d).length) o.p[id] = d; }
  try { await navigator.clipboard.writeText('Ajustes de la Mesa Deléctrico (solo lo que cambié):\n' + JSON.stringify(o)); ayuda('Copiado. Pegalo en el chat con Claude.'); } catch { ayuda('El navegador no dejó copiar. Probá de nuevo.'); } };
async function mp3(L, Rr, av) { const enc = new lamejs.Mp3Encoder(2, SR, 320), n = 1152 * 40, out = [], c = (D, i) => { const s = D.subarray(i, i + n), o = new Int16Array(s.length); for (let j = 0; j < s.length; j++) o[j] = lim(s[j], -1, 1) * 32767; return o; }; for (let i = 0; i < L.length; i += n) { const b = enc.encodeBuffer(c(L, i), c(Rr, i)); if (b.length) out.push(new Uint8Array(b)); if (i / n % 4 < 1) { av(i / L.length); await new Promise(r => setTimeout(r)); } } const f = enc.flush(); if (f.length) out.push(new Uint8Array(f)); return new Blob(out, { type: 'audio/mpeg' }); }
$('exp').onclick = async () => { const d = await Promise.race([window.claude?.use?.('downloads') ?? null, new Promise(r => setTimeout(r, 4000, null))]); if (!d) return dialogo('La descarga no está disponible en esta vista. Usá "Copiar ajustes" y pegáselos a Claude para que te arme el archivo.', [['Cerrar', cerrar]]); if (son) parar(); let no = false;
  dialogo('Armando el tema con tu mezcla. Tarda un par de minutos; dejá esta pestaña abierta.', [['Cancelar', () => { no = true; cerrar(); }]], 0);
  try { const av = (a, b) => v => { if (no) throw 0; $('dp').value = a + v * b; }, foto = cl(E), [L, Q] = await exportar(INFO, foto, 0, INFO.compases + 2, av(0, .75)); const bl = await mp3(L, Q, av(.75, .25)); const sv = () => d.save({ filename: `Delectrico remix ${foto.bpm} BPM.mp3`, data: bl }).then(cerrar, e => dialogo(e.code === 'declined' ? 'No se guardó.' : 'No se pudo guardar: ' + (e.message || e.code), [['Reintentar', sv], ['Cerrar', cerrar]])); dialogo('Listo.', [['Guardar MP3', sv], ['Cerrar', cerrar]]); }
  catch (e) { if (!no) dialogo('Falló la exportación: ' + (e.message || e) + '. Usá "Copiar ajustes" y pegáselos a Claude.', [['Cerrar', cerrar]]); } };

(async () => {
  try { const r = await fetch('pistas.json'); if (!r.ok) throw Error(r.status); INFO = await r.json(); } catch (e) { $('play').textContent = 'Sin audio'; ayuda('No se pudo cargar la mesa. Recargá la página.'); return; }
  ids = INFO.orden; E = estadoInicial(ids); base = cl(E); let loc; try { loc = JSON.parse(localStorage.getItem(CL)); } catch { } if (valido(loc)) E = loc; inicio();
  try { const d = await window.claude?.use?.('db'); if (!d) return; const doc = d.doc('mezcla/actual'), s = await doc.get(); if (s.exists) { const x = JSON.parse(s.data().json); if (valido(x) && x.t > (E.t || 0)) { E = x; if (son) saltar(actual()); pintar(); } } if (!s.metadata?.fromCache) { nube = doc; if (E.t && (!s.exists || s.data().t < E.t)) subir(); } } catch { }
})();
}
