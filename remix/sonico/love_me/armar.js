// Arma las versiones de Love Me dentro de Sónico (servido en localhost:8130, con la librería). LC_ALL=C.UTF-8 por los acentos.
//   node armar.js DIR afterlife nivelar            mide cada pista suelta y guarda DIR/niveles_afterlife.json
//   node armar.js DIR afterlife zip                guarda DIR/afterlife.zip
//   node armar.js DIR afterlife '[[0,51],[51,102]]' [voz]   renderiza esos compases a DIR/afterlife_<a>.f32; con "voz", en cambio, la voz y la base sueltas, sin máster
// DIR tiene voz_<bpm>.wav (la voz estirada al tempo de cada versión: ver README) y cortes.json.
const { chromium } = require('playwright'), fs = require('fs'), [DIR, v, que, voz] = process.argv.slice(2), BPM = { afterlife: 125, hansen: 122, mind: 124 }[v];
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ acceptDownloads: true, viewport: { width: 1500, height: 950 } })).newPage(); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 500)));
  await p.exposeFunction('escribe', (n, s) => fs.appendFileSync(`${DIR}/${n}`, Buffer.from(s, 'base64')));
  await p.goto(`http://localhost:${process.env.PTO || 8130}/index.html`); await p.waitForFunction('globalThis.LISTO'); await p.keyboard.press('Escape');
  await p.route('**/voz-love-me.flac', r => r.fulfill({ path: `${DIR}/voz_${BPM}.flac`, contentType: 'audio/flac' }));
  await p.addScriptTag({ path: __dirname + '/../epicas.js' }); await p.addScriptTag({ path: __dirname + '/versiones.js' });
  const niv = `${DIR}/niveles_${v}.json`, N = que != 'nivelar' && fs.existsSync(niv) ? JSON.parse(fs.readFileSync(niv)) : null;
  console.log(v, await p.evaluate(async ([v, bpm, cortes, N]) => {
    Fluido.pausa = 1; P = proyectoVacio('Love Me', bpm); const s = await Banco.sumar(await (await fetch('voz-love-me.flac')).blob(), `Love Me, voz original a ${bpm}.flac`, { analizar: false, queda: 1, carpeta: 'Love Me' }); s.bpm = bpm; s.cero = 0; s.tono = 10; s.escala = 'menor'; LOVE_ME.VOZ.audio = s; LOVE_ME.VOZ.cortes = cortes;
    const t = LOVE_ME.versiones[v](); globalThis.TOTAL = t;
    if (N) for (const p of P.pistas) if (N[p.n] != null) { const d = N[p.n]; p.vol = dbFader(faderDb(p.vol) + d); if (p.auto.vol) p.auto.vol = p.auto.vol.map(([b, x]) => [b, dbFader(faderDb(x) + d)]); }
    await ponerProyecto(P); Fluido.pausa = 1; const falta = await Banco.preparar(P); UI.ajustar?.(); return `${t} compases, ${P.pistas.length} pistas, ${P.pistas.reduce((n, q) => n + q.clips.length, 0)} clips` + (falta.length ? ' FALTA ' + falta.join() : '');
  }, [v, BPM, JSON.parse(fs.readFileSync(`${DIR}/cortes.json`)), N]));
  if (que == 'nivelar') {
    const V = JSON.parse(voz), R = await Promise.all(V.map(([a, z]) => p.evaluate(async ([a, z]) => {
      const Q = copiaP(); cancelar = false; Q.pistas.forEach(p => { if (p.tipo != 'grupo') delete p.grupo; p.envA = p.envB = 0; }); const T = Q.pistas.filter(p => p.tipo != 'envio' && p.tipo != 'grupo' && p.clips.some(c => c.ini < z * 4 && c.ini + c.dur > a * 4)), o = {};
      const X = await pasarAudio(Q, a * 4, z * 4, { exacto: 1, salidas: T.map(p => p.id) }); for (let i = 0; i < T.length; i++) { const m = await Obrero.pedir('medir', { canales: [X[2 * i], X[2 * i + 1]], sr: SR }); o[T[i].n] = m.lufs; } return o; }, [a, z])));
    const M = {}; for (const r of R) for (const k in r) if (isFinite(r[k])) M[k] = Math.max(M[k] ?? -99, r[k]); const OBJ = JSON.parse(fs.readFileSync(__dirname + '/niveles.json'))[v], D = {};
    for (const k in M) { if (OBJ[k] == null) { console.log('sin objetivo', k, M[k].toFixed(1)); continue; } D[k] = +(OBJ[k] - M[k]).toFixed(2); } for (const k in OBJ) if (M[k] == null) { const h = D[k.replace(/ 2$/, '')]; if (h != null) D[k] = h; else console.log('sin medir', k); } fs.writeFileSync(niv, JSON.stringify(D)); console.log(JSON.stringify(D));
  } else if (que == 'zip') { await p.waitForTimeout(500); await p.screenshot({ path: `${DIR}/${v}.png` }); const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.evaluate(() => { bajarProyecto(); })]); await d.saveAs(`${DIR}/${v}.zip`); console.log((fs.statSync(`${DIR}/${v}.zip`).size / 1e6).toFixed(1), 'MB'); }
  else await Promise.all(JSON.parse(que).map(([a, z]) => p.evaluate(async ([v, a, z, sep]) => {
    const Q = copiaP(), pre = Math.min(a, 4), k = Math.round(pre * 240 / Q.bpm * SR); cancelar = false; const guardar = async (X, n) => { const L = X[0], R = X[1], o = new Float32Array((L.length - k) * 2); for (let i = k; i < L.length; i++) { o[2 * (i - k)] = L[i]; o[2 * (i - k) + 1] = R[i]; } const u = new Uint8Array(o.buffer), c = 3 * 2 ** 19; for (let i = 0; i < u.length; i += c) { const s = await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.readAsDataURL(new Blob([u.subarray(i, i + c)])); }); await escribe(`${n}_${String(a).padStart(3, '0')}.f32`, s); } }, uno = async (Q, n) => guardar(await pasarAudio(Q, (a - pre) * 4, z * 4, { exacto: 1 }), n);
    if (!sep) return uno(Q, v);
    const G = Q.pistas.filter(p => p.tipo == 'grupo'), X = await pasarAudio(Q, (a - pre) * 4, z * 4, { exacto: 1, salidas: G.map(p => p.id) }), n = X[0].length; for (const w of ['voz', 'base']) { const Y = [new Float32Array(n), new Float32Array(n)]; G.forEach((g, i) => { if ((g.n == 'Voz') == (w == 'voz')) for (const c of [0, 1]) for (let k = 0; k < n; k++) Y[c][k] += X[2 * i + c][k]; }); await guardar(Y, `${v}-${w}`); }
  }, [v, a, z, voz])));
  await b.close();
})().catch(e => { console.log('FALLO', e.message.slice(0, 600)); process.exit(1); });
