// Imprime cada canal de la mesa por separado (mesa servida en localhost:8131, con un mudo.html vacío).
// node imprimir.js id[,id...]  -> imp/ID.f32 (estéreo intercalado). "ref" = salida oficial; "seco" = suma sin el pegamento final
const { chromium } = require('playwright'), fs = require('fs'), M = fs.readFileSync(__dirname + '/../oficial.json', 'utf8');
(async () => { const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
await p.exposeFunction('escribe', (n, s) => fs.appendFileSync(n, Buffer.from(s, 'base64')));
await p.goto('http://localhost:8131/mudo.html'); for (const f of ['mezcla.js', 'motor.js', 'estructura.js']) await p.addScriptTag({ url: f });
for (const id of process.argv[2].split(',')) { const n = `imp/${id}.f32`; fs.rmSync(n, { force: true }); const t = Date.now();
await p.evaluate(async ([id, n, m]) => { CARPETA = 'a3/'; const I = await (await fetch('pistas.json')).json(), E = completar(JSON.parse(m), I); const todo = id == 'ref' || id == 'seco';
 if (!todo) E.p[id].s = true; const T0 = globalThis.T0 ||= traer; traer = todo ? T0 : (I, E, k) => T0(I, E, k, id);
 const [L, R] = await exportar(I, E, 0, E.len + 2, () => { }, id != 'ref'); const o = new Float32Array(L.length * 2); for (let i = 0; i < L.length; i++) { o[2 * i] = L[i]; o[2 * i + 1] = R[i]; }
 const u = new Uint8Array(o.buffer), c = 3 * 2 ** 19; for (let i = 0; i < u.length; i += c) { const f = new FileReader(); const s = await new Promise(r => { f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(new Blob([u.subarray(i, i + c)])); }); await escribe(n, s); } }, [id, n, M]); console.log(id, (Date.now() - t) / 1000); } await b.close(); })();
