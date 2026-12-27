// Estructura: que pedazo de cada sonido suena en cada compas, y las operaciones para cortar, repetir y mover.
// Un canal guarda "clips": [compas del tema, largo, compas de donde sale el audio]. Sin clips, suena tal cual fue grabado.
const FUENTE = 184, clipsDe = (E, id) => E.p[id].clips ?? [[0, FUENTE, 0]];
const fuenteEn = (E, id, b) => { b -= (E.p[id].d || 0) / 16; for (const [t, l, s] of clipsDe(E, id)) if (b >= t && b < t + l) return s + b - t; return -1; };
function unirClips(L) {
  const o = []; for (const [t, l, s] of L.filter(c => c[1] > 1e-6).sort((a, b) => a[0] - b[0])) { const u = o.at(-1); if (u && Math.abs(u[0] + u[1] - t) < 1e-6 && Math.abs(u[2] + u[1] - s) < 1e-6) u[1] += l; else o.push([t, l, s]); } return o;
}
const cortarClips = (L, a, b) => L.map(([t, l, s]) => { const x = Math.max(t, a), y = Math.min(t + l, b); return [x - a, y - x, s + x - t]; }).filter(c => c[1] > 1e-6);
const cortarNotas = (L, a, b) => (L ?? []).filter(n => n[0] >= a - 1e-6 && n[0] < b - 1e-6).map(n => [n[0] - a, ...n.slice(1)]);
const cortarCurva = (c, a, b, log) => [[0, valor(c, a + 1e-4, log)], ...c.filter(p => p[0] > a + 1e-4 && p[0] < b - 1e-4).map(([q, v]) => [q - a, v]), [b - a, valor(c, b - 1e-4, log)]];
// Saca los puntos que no cambian nada, para que la curva siga siendo facil de leer
function limpiarCurva(c, log) {
  const ig = (x, y) => Math.abs(x - y) <= 1e-5 * (1 + Math.abs(y)) + 2e-4 * (log ? Math.abs(y) : 1); let o = [];
  for (const p of c) { const u = o.at(-1); if (u && Math.abs(u[0] - p[0]) < 1e-6 && ig(u[1], p[1])) continue; o.push(p); }
  for (let i = 1; i < o.length - 1;) { const [a, p, z] = [o[i - 1], o[i], o[i + 1]]; if (p[0] - a[0] > 1e-6 && z[0] - p[0] > 1e-6 && ig(valor([a, z], p[0], log), p[1])) o.splice(i, 1); else i++; }
  if (o.length > 1 && ig(o[0][1], o[1][1])) o.shift(); if (o.length > 1 && ig(o.at(-1)[1], o.at(-2)[1])) o.pop(); return o;
}
// Rearma el tema entero con una lista de tramos [desde, hasta) del tema actual, en el orden que se quiera
function reordenar(E, L) {
  L = L.filter(([a, b]) => b > a); const N = L.reduce((s, [a, b]) => s + b - a, 0), ini = []; let t = 0; for (const [a, b] of L) { ini.push(t); t += b - a; }
  for (const id in E.p) { const p = E.p[id];
    for (const k in p.c) if (p.c[k].length > 1) p.c[k] = limpiarCurva(L.flatMap(([a, b], i) => cortarCurva(p.c[k], a, b, LOG.has(k)).map(([q, v]) => [q + ini[i], v])), LOG.has(k));
    p.clips = unirClips(L.flatMap(([a, b], i) => cortarClips(clipsDe(E, id), a, b).map(([q, l, s]) => [q + ini[i], l, s]))); if (p.notas) p.notas = L.flatMap(([a, b], i) => cortarNotas(p.notas, a, b).map(([q, ...r]) => [q + ini[i], ...r])); }
  const tr = {}, sec = []; let cortes = [];
  L.forEach(([a, b], i) => { const d = ini[i] - a; for (const D of dropsDe(E)) if (D >= a && D < b) tr[D + d] = D === a && i && Math.abs(L[i - 1][1] - a) > 1e-6 ? { ...E.tr[D], t: 'sin', g: 'no', r: 'no' } : { ...E.tr[D] };   // un drop repetido no vuelve a cortar la musica
    cortes = cortes.concat(E.cortes.filter(c => c.b > a && c.a < b).map(c => ({ ...c, a: Math.max(c.a, a) + d, b: Math.min(c.b, b) + d })));
    const pre = E.sec.filter(s => s[1] <= a + 1e-6).at(-1), sigue = i && Math.abs(L[i - 1][1] - a) < 1e-6; if (pre && (pre[1] > a - 1e-6 || !sigue)) sec.push([pre[0], ini[i]]); for (const s of E.sec) if (s[1] > a + 1e-6 && s[1] < b) sec.push([s[0], s[1] + d]); });
  E.tr = tr; E.cortes = cortes; E.sec = sec; E.len = N; return E;
}
// Copia un pedazo de un solo canal (audio, notas y curvas) y lo pega en otro lado
const copiarTramo = (E, id, a, b) => ({ l: b - a, f: fte(E, id), v: E.p[id].v, clips: cortarClips(clipsDe(E, id), a, b), notas: cortarNotas(E.p[id].notas, a, b), c: Object.fromEntries(Object.keys(E.p[id].c).map(k => [k, cortarCurva(E.p[id].c[k], a, b, LOG.has(k))])) });
function vaciarTramo(E, id, a, b) { const p = E.p[id], L = clipsDe(E, id); p.clips = unirClips([...cortarClips(L, 0, a), ...cortarClips(L, b, E.len).map(([t, l, s]) => [t + b, l, s])]); if (p.notas) p.notas = p.notas.filter(n => n[0] < a - 1e-6 || n[0] >= b - 1e-6); }
function pegarTramo(E, id, q, en) {
  const l = Math.min(q.l, E.len - en), fin = en + l, p = E.p[id]; if (l <= 0) return; vaciarTramo(E, id, en, fin);
  p.clips = unirClips([...p.clips, ...cortarClips(q.clips, 0, l).map(([t, n, s]) => [t + en, n, s])]); if (p.notas) p.notas = [...p.notas, ...cortarNotas(q.notas, 0, l).map(([b, ...r]) => [b + en, ...r])].sort((a, b) => a[0] - b[0]);
  for (const k in p.c) { const log = LOG.has(k), c = p.c[k]; p.c[k] = limpiarCurva([...(en > 0 ? cortarCurva(c, 0, en, log) : []), ...cortarCurva(q.c[k], 0, l, log).map(([b, v]) => [b + en, v]), ...(fin < E.len ? cortarCurva(c, fin, E.len, log).map(([b, v]) => [b + fin, v]) : [])], log); }
}
