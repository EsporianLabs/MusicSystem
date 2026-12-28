/* Automatizar: hacer que una perilla se mueva sola a lo largo del tema. Y el mapa del efecto Espacio 3D. */
const MUEVE = {
  vol: { n: 'Volumen', d: [0, p => p.vol], k: () => 'vol' }, pan: { n: 'Paneo', d: [-.8, .8], k: () => 'pan' },
  filtro: { n: 'Filtro', d: [250, 18000], fx: ['filtro', 'f', { f: 20000, q: 2 }] },
  reverb: { n: 'Reverb', d: [p => p.fx.some(f => f.tipo == 'reverb') ? 0 : p.envA || 0, p => p.fx.some(f => f.tipo == 'reverb') ? .7 : dbFader(-4)], env: 'envA', fx: ['reverb', 'mez', { mez: 0, tam: 4 }] },
  eco: { n: 'Eco', d: [p => p.fx.some(f => f.tipo == 'eco') ? 0 : p.envB || 0, p => p.fx.some(f => f.tipo == 'eco') ? .6 : dbFader(-5)], env: 'envB', fx: ['eco', 'mez', { mez: 0 }] },
  lado: { n: 'Lado (3D)', d: [-.9, .9], fx: ['espacio', 'x', { ape: 0, dist: 0 }] }, ape: { n: 'Apertura (3D)', d: [0, 1], fx: ['espacio', 'ape', { ape: 0, dist: 0 }] },
  dist: { n: 'Distancia (3D)', d: [0, .9], fx: ['espacio', 'dist', { ape: 0, dist: 0 }] }, gira: { n: 'Gira (3D)', d: [0, .9], fx: ['espacio', 'gira', { ape: 0, dist: 0 }] }
};
/* Cada dibujo: nombre, valor de 0 (desde) a 1 (hasta) según u (avance de 0 a 1) o v (avance dentro de la vuelta), si se repite. */
const FORMAS = {
  sube: ['Sube', u => u], baja: ['Baja', u => 1 - u], monte: ['Sube y vuelve', u => Math.sin(Math.PI * u)], pozo: ['Baja y vuelve', u => 1 - Math.sin(Math.PI * u)],
  ola: ['Va y viene', v => .5 - .5 * Math.cos(2 * Math.PI * v), 1], golpe: ['Golpe y cae', v => 1 - v, 1], cola: ['Al final de la frase', v => v, 1]
};
const MV = { que: 'filtro', forma: 'sube', lugar: '', cada: 4, fin: 'vuelve', de: null, a: null };
const existeFx = (p, D) => D.fx && p.fx.find(f => f.tipo == D.fx[0]);
/** Qué curva es: la del efecto si ya está; si no, el envío; si no, null (se agrega el efecto al poner la curva). */
function claveDe(p, q) { const D = MUEVE[q]; if (!D) return especAuto(p, q) ? q : null; if (D.k) return D.k(); const f = existeFx(p, D); return f ? f.id + '.' + D.fx[1] : D.env && p.tipo != 'envio' && p.tipo != 'maestro' ? D.env : null; }
const especDe = (p, q) => { const k = claveDe(p, q); return k ? especAuto(p, k) : EFECTOS[MUEVE[q].fx[0]].p[MUEVE[q].fx[1]]; };
function extremos(p) { const s = especDe(p, MV.que), D = MUEVE[MV.que], d = (D ? D.d.map(x => typeof x == 'function' ? x(p) : x) : [desnorm(s, .15), desnorm(s, .85)]); return [MV.de ?? d[0], MV.a ?? d[1]]; }
const partesDe = () => { const M_ = [...P.marcas].sort((x, y) => x.b - y.b), f = finTema(); return M_.map((m, i) => [m.n, m.b, M_[i + 1]?.b ?? f]).filter(x => x[2] > x[1]); };
function donde() { const L = MV.lugar || (sel.tramo ? 'tramo' : 'c8'); if (L == 'tramo' && sel.tramo) return sel.tramo; if (L == 'todo') return [0, finTema()]; if (L[0] == 'p') { const x = partesDe()[+L.slice(1)]; if (x) return [x[1], x[2]]; } const a = Math.floor(cursor / 4 + 1e-6) * 4; return [a, a + 4 * (+L.slice(1) || 8)]; }
/** Los puntos de un dibujo entre a y b, con valores de 0 a 1. */
function puntosDe(forma, a, b, cada, de, ha) {
  const [, f, rep] = FORMAS[forma], V = u => de + (ha - de) * f(u), R = []; if (!rep) { const n = forma == 'sube' || forma == 'baja' ? 1 : 16; for (let i = 0; i <= n; i++) R.push([a + (b - a) * i / n, V(i / n)]); return R; }
  for (let t = a; t < b - 1e-6; t += cada) { const z = Math.min(b, t + cada); if (forma == 'ola') for (let i = 0; i < 12; i++) { const x = t + cada * i / 12; if (x < b) R.push([x, V(i / 12)]); } else if (forma == 'golpe') R.push([t, V(0)], [z - .04, V((z - .04 - t) / cada)]); else { const l = Math.min(4, cada / 4), i = t + cada - l; if (i < b) R.push([t, V(0)], [i, V(0)], [Math.min(b, i + l * .6), V(1)], [z - .04, V(1)]); } }
  return R;
}
/** Pone una curva en un tramo sin tocar lo de afuera. Entra y sale en un ratito para que no haga clic. */
function ponerCurva(p, k, a, b, pts, fin) {
  const e = .06, s = especAuto(p, k), C = p.auto[k] || [], v0 = norm(s, valorPar(p, k)), base = x => C.length ? valorEn(C, x) : v0, R = C.filter(q => q[0] < a - e), sig = C.find(q => q[0] > b); if (a > e) R.push([a - e, base(a - e)]);
  for (const [t, v] of pts) R.push([limita(t, a, b - e), limita(v, 0, 1)]); const u = R.at(-1)[1]; if (fin == 'vuelve') R.push([b, base(b)]); else { R.push([b, u]); if (sig && sig[0] - e > b) R.push([sig[0] - e, u]); } R.push(...C.filter(q => q[0] > b)); p.auto[k] = R;
}
function verCurva(p, k, a) { p.verAuto = k; if (vista != 'arr') ver('arr'); setTimeout(() => { if (a != null) { const x = a * V.zx; if (x < scr.scrollLeft || x > scr.scrollLeft + scr.clientWidth * .7) scr.scrollLeft = Math.max(0, x - 80); } const f = filas.find(f => f.p.id == p.id); if (f && (f.y < scr.scrollTop || f.y + f.a > scr.scrollTop + scr.clientHeight - RG)) scr.scrollTop = Math.max(0, f.y - 20); }); }
function aplicarMov(o) {
  const p = elegida(); if (!p) return; if (o) Object.assign(MV, { de: null, a: null, fin: 'vuelve' }, o); const [a, b] = donde(); if (b - a < .5) return avisar('Ese tramo es muy corto'); const rep = FORMAS[MV.forma][2]; if (rep && (b - a) / MV.cada > 250) return avisar('Son demasiadas vueltas para ese tramo: elegí una vuelta más larga');
  let k = claveDe(p, MV.que); const [de, ha] = extremos(p); if (!k) { const [t, q, v] = MUEVE[MV.que].fx, f = nuevoFx(t, v); p.fx.push(f); k = f.id + '.' + q; } const s = especAuto(p, k); ponerCurva(p, k, a, b, puntosDe(MV.forma, a, b, MV.cada, norm(s, de), norm(s, ha)), MV.fin); verCurva(p, k, a); cambio('Automatizar'); avisar(`${nomMov(p, k)}: del compás ${fmtC(a)} al ${fmtC(b)}, en “${p.n}”`, 'Deshacer', deshacer);
}
const nomMov = (p, k) => autoOpciones(p).find(o => o[0] == k)?.[1] || k;
let automatizar = function (p, k) { sel.pista = p.id; if (k) { const f = Object.keys(MUEVE).find(q => claveDe(p, q) == k); Object.assign(MV, { que: f || k, de: null, a: null }); p.verAuto = k; } if (vista != 'arr') ver('arr'); const A = $('abajo'); tabAb = 'aut'; A.classList.remove('cerr'); if (A.offsetHeight < 330) A.style.height = Math.min(330, innerHeight * .5) + 'px'; k ? cambio('Ver', { junta: 'ver' }) : redibujar(); };
const dibForma = (k, w = 46, a = 20) => { const P_ = puntosDe(k, 0, 1, k == 'cola' ? 1 : 1 / 3, 0, 1); return `<svg viewBox="-1 -2 ${w + 2} ${a + 4}" width="${w}" height="${a}" aria-hidden="true"><polyline points="${P_.map(([x, y]) => (x * w).toFixed(1) + ',' + ((1 - y) * a).toFixed(1)).join(' ')}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`; };
const IDEAS_MV = [
  ['Subida con filtro', 'Tapado y se abre hasta el drop', { que: 'filtro', forma: 'sube' }], ['Se hunde bajo el agua', 'El filtro cierra y vuelve', { que: 'filtro', forma: 'pozo' }],
  ['Tirar al vacío', 'Reverb solo al final de cada frase', { que: 'reverb', forma: 'cola', cada: 16 }], ['Eco al final de la frase', 'Repite y se va', { que: 'eco', forma: 'cola', cada: 16 }],
  ['De lado a lado', 'Cruza la sala cada 2 compases', { que: 'lado', forma: 'ola', cada: 8 }], ['Gira alrededor tuyo', 'Empieza quieto y va tomando vuelo', { que: 'gira', forma: 'sube' }],
  ['Se abre de golpe', 'Ancho entero en ese tramo', { que: 'ape', forma: 'sube', de: 1, a: 1 }], ['Viene de lejos', 'Arranca al fondo y llega adelante', { que: 'dist', forma: 'baja' }]
];
UI.vMover = () => {
  const p = elegida(); if (!p) return h('div', { class: 'vacio' }, 'Elegí una pista del arreglo y después qué querés que se mueva.'); if (!MUEVE[MV.que] && !especAuto(p, MV.que)) Object.assign(MV, { que: 'filtro', de: null, a: null });
  const s = especDe(p, MV.que), k = claveDe(p, MV.que), [de, ha] = extremos(p), [a, b] = donde(), F = FORMAS[MV.forma], re = () => UI.abajo(), t = x => { const g = x * 60 / P.bpm; return Math.floor(g / 60) + ':' + String(Math.floor(g % 60)).padStart(2, '0'); };
  const que = Object.entries(MUEVE).map(([q, D]) => { const kk = claveDe(p, q); return h('button', { 'aria-pressed': String(MV.que == q), onclick: () => { Object.assign(MV, { que: q, de: null, a: null }); if (kk && p.auto[kk]?.length) verCurva(p, kk); redibujar(); } }, (kk && p.auto[kk]?.length ? '● ' : '') + D.n); });
  const otra = h('select', { 'aria-label': 'Otra perilla', onchange: e => { if (e.target.value) { Object.assign(MV, { que: e.target.value, de: null, a: null }); re(); } } }, h('option', { value: '' }, 'Otra perilla…'), autoOpciones(p).map(([q, n]) => h('option', { value: q, selected: q == MV.que }, n)));
  const L = MV.lugar || (sel.tramo ? 'tramo' : 'c8'), lug = h('select', { 'aria-label': 'Dónde', onchange: e => { MV.lugar = e.target.value; e.target.blur(); re(); } }, sel.tramo ? h('option', { value: 'tramo', selected: L == 'tramo' }, 'Lo marcado en la regla') : '', h('optgroup', { label: 'Desde el cursor' }, [1, 2, 4, 8, 16, 32].map(n => h('option', { value: 'c' + n, selected: L == 'c' + n }, n == 1 ? '1 compás' : n + ' compases'))), partesDe().length ? h('optgroup', { label: 'Partes del tema' }, partesDe().map(([n, x], i) => h('option', { value: 'p' + i, selected: L == 'p' + i }, `${n} (compás ${fmtC(x)})`))) : '', h('option', { value: 'todo', selected: L == 'todo' }, 'Todo el tema'));
  const kn = (n, c, v) => perilla(s, v, { n, poner: x => { MV[c] = x; }, listo: re }), cur = Object.keys(p.auto).filter(q => p.auto[q]?.length && especAuto(p, q)), paso = (n, x, ...c) => h('div', { class: 'mvP' }, h('b', {}, n, ' ', h('span', {}, x)), ...c);
  return h('div', { class: 'toc mov' }, h('div', { class: 'mvI' },
    paso('1. Qué se mueve', k ? '' : `se agrega ${EFECTOS[MUEVE[MV.que].fx[0]].n} a la pista`, h('div', { class: 'chips' }, que, otra)),
    paso('2. Cómo', '', h('div', { class: 'mvF' }, Object.entries(FORMAS).map(([f, [n]]) => { const x = h('button', { 'aria-pressed': String(MV.forma == f), onclick: () => { MV.forma = f; if (f == 'cola' && MV.cada < 8) MV.cada = 16; re(); } }); x.innerHTML = dibForma(f); x.append(n); return x; }))),
    h('div', { class: 'mvL' }, paso('3. Dónde', `del compás ${fmtC(a)} al ${fmtC(b)} · ${t(a)} a ${t(b)}`, h('div', { class: 'fila' }, lug, F[2] ? h('select', { 'aria-label': 'Cada cuánto se repite', onchange: e => { MV.cada = +e.target.value; e.target.blur(); re(); } }, [[1, 'cada tiempo'], [2, 'cada 2 tiempos'], [4, 'cada compás'], [8, 'cada 2 compases'], [16, 'cada 4 compases'], [32, 'cada 8 compases']].map(([v, n]) => h('option', { value: v, selected: v == MV.cada }, n))) : '', h('select', { 'aria-label': 'Al terminar', onchange: e => { MV.fin = e.target.value; e.target.blur(); } }, [['vuelve', 'Después vuelve como estaba'], ['queda', 'Después se queda así']].map(([v, n]) => h('option', { value: v, selected: v == MV.fin }, n))))), kn('Desde', 'de', de), kn('Hasta', 'a', ha)),
    h('div', { class: 'fila' }, h('button', { class: 'fuerte', onclick: () => aplicarMov() }, 'Poner en el tema'), h('button', { onclick: () => { const [x] = donde(); irA(Math.max(0, x - 4)); if (!M?.sonando) tocar(); } }, 'Escuchar ese tramo'), h('span', { css: 'color:var(--t2)' }, 'Después ajustás la curva en el arreglo: click pone un punto, arrastrar lo mueve, doble click lo saca.'))),
    h('div', { class: 'tocR' }, h('div', {}, h('b', {}, `Ya se mueve en “${p.n}”`), cur.length ? h('div', { class: 'chips' }, cur.map(q => h('span', { class: 'gr' }, h('button', { 'aria-pressed': String(p.verAuto == q), title: 'Ver la curva en el arreglo', onclick: () => { const f = Object.keys(MUEVE).find(x => claveDe(p, x) == q); Object.assign(MV, { que: f || q, de: null, a: null }); verCurva(p, q, p.auto[q][0][0]); cambio('Ver', { junta: 'ver' }); } }, nomMov(p, q)), h('button', { title: 'Borrar esta curva', 'aria-label': 'Borrar la curva de ' + nomMov(p, q), onclick: () => { delete p.auto[q]; cambio('Borrar curva'); } }, '✕')))) : h('p', {}, 'Nada todavía.')),
      h('div', {}, h('b', {}, 'Ideas de un click'), h('p', {}, 'Se ponen en el tramo del paso 3.'), h('div', { class: 'mvD' }, IDEAS_MV.map(([n, d, o]) => h('button', { onclick: () => aplicarMov(o) }, h('b', {}, n), h('small', {}, d)))))));
};

/* ---------- mapa del Espacio 3D: vos en el medio, visto de arriba ---------- */
let mapa3D = null;
function mapaEspacio(G, p, f) {
  const W = 220, H = 150, cx = W / 2, cy = 82, R = d => 20 + d * 44, va = k => { const C = p.auto[f.id + '.' + k]; return M?.sonando && C?.length ? desnorm(EFECTOS.espacio.p[k], valorEn(C, M.pulso)) : f.p[k]; };
  const dib = () => {
    const g = lienzo(G, W, H), x = va('x'), d = va('dist'), ape = va('ape'), gi = va('gira'), fa = M?.sonando ? 2 * Math.PI * M.pulso / f.p.cada : 0; g.strokeStyle = '#ffffff1c'; g.lineWidth = 1; for (const q of [0, .5, 1]) { g.beginPath(); g.arc(cx, cy, R(q), 0, 7); g.stroke(); } g.fillStyle = '#a9adab'; g.font = '10px Inter,sans-serif'; g.textAlign = 'center'; g.fillText('adelante', cx, 10); g.textAlign = 'left'; g.fillText('izq', 4, cy + 3); g.textAlign = 'right'; g.fillText('der', W - 4, cy + 3); g.textAlign = 'left';
    g.fillStyle = '#6d777e'; g.beginPath(); g.arc(cx, cy, 8, 0, 7); g.fill(); g.beginPath(); g.moveTo(cx - 4, cy - 7); g.lineTo(cx, cy - 13); g.lineTo(cx + 4, cy - 7); g.fill();
    const ac = x * 1.4 + (gi > .02 ? fa : 0), r = R(d), px = cx + Math.sin(ac) * r, py = cy - Math.cos(ac) * r; if (gi > .02) { g.strokeStyle = p.color; g.setLineDash([3, 4]); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.setLineDash([]); }
    g.strokeStyle = p.color; g.globalAlpha = .45; g.lineWidth = 10; g.lineCap = 'round'; const an2 = .05 + ape * 1.35; g.beginPath(); g.arc(cx, cy, r, ac - Math.PI / 2 - an2, ac - Math.PI / 2 + an2); g.stroke(); g.globalAlpha = 1; g.fillStyle = '#ecebe6'; g.beginPath(); g.arc(px, py, 6, 0, 7); g.fill();
  };
  const mete = e => { const r = G.getBoundingClientRect(), dx = e.clientX - r.left - cx, dy = cy - (e.clientY - r.top); f.p.x = limita(Math.atan2(dx, Math.max(dy, 0)) / 1.4, -1, 1); if (Math.abs(f.p.x) < .06) f.p.x = 0; f.p.dist = limita((Math.hypot(dx, dy) - 20) / 44, 0, 1); M?.poner(p.id, f.id + '.x', f.p.x); M?.poner(p.id, f.id + '.dist', f.p.dist); dib(); };
  G.onpointerdown = e => { G.setPointerCapture(e.pointerId); mete(e); }; G.onpointermove = e => { if (e.buttons) mete(e); }; G.onpointerup = () => cambio('Lugar del sonido', { junta: f.id }); mapa3D = { G, dib }; setTimeout(dib); return dib;
}
{ const v = UI.medir; UI.medir = () => { v?.(); if (mapa3D?.G.isConnected) mapa3D.dib(); }; }
