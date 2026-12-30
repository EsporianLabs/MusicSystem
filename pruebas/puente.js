// Prueba del puente VST en una compu de verdad: usa el mismo código de estudio/vst.js, con un escritorio hecho con Node.
const fs = require('fs'), os = require('os'), cp = require('child_process'), vm = require('vm'), path = require('path');
const EST = path.join(__dirname, '..', 'estudio'), P = fs.promises, dice = t => console.log(process.env.GITHUB_ACTIONS ? `::notice::${t}` : t);
let ERR = ''; process.env.PUENTE_DIAG = '1';
const d = { os: { platform: async () => process.platform, homedir: async () => process.env.CASA_VST || os.homedir() },
  fs: { readFile: async (a, e) => e ? P.readFile(a, e) : new Uint8Array(await P.readFile(a)), writeFile: (a, x, e) => P.writeFile(a, x, e), appendFile: (a, x, e) => P.appendFile(a, x, e), exists: async a => fs.existsSync(a), mkdir: (a, o) => P.mkdir(a, o), rm: (a, o) => P.rm(a, o), rename: (a, b) => P.rename(a, b), readdir: async a => (await P.readdir(a, { withFileTypes: true })).map(x => ({ name: x.name, isDirectory: x.isDirectory() })) },
  childProcess: { spawn(c, a, o) { const p = cp.spawn(c, a, o); p.stdin.on('error', () => { }); return { stdout: { on: (e, f) => p.stdout.on(e, x => f(x.toString())) }, stderr: { on: (e, f) => p.stderr.on(e, x => { ERR = (ERR + x).slice(-900); f(x.toString()); }) }, stdin: { write: async t => p.stdin.write(t) }, on: (e, f) => p.on(e == 'exit' ? 'close' : e, f), kill: async () => p.kill() }; } } };
const X = { console, setTimeout, clearTimeout, TextEncoder, Uint8Array, Error, Blob, claude: { use: async () => d }, fetch: async a => ({ text: () => P.readFile(path.join(EST, a), 'utf8') }) }; X.globalThis = X;
vm.runInNewContext(fs.readFileSync(path.join(EST, 'vst.js'), 'utf8') + ';globalThis.Puente=Puente;globalThis.VST_GRATIS=VST_GRATIS;globalThis.UV=UV', X); const { Puente } = X;
/** Ocho segundos de silencio con un golpe en el segundo 1. */
function wav() { const n = 44100 * 8, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(44100, 24); b.writeUInt32LE(176400, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40); for (let i = 0; i < 200; i++) for (const c of [0, 2]) b.writeInt16LE(20000 * Math.sin(i / 8), 44 + (44100 + i) * 4 + c); return new Uint8Array(b); }
const plazo = (p, s, n) => Promise.race([p, new Promise((_, j) => setTimeout(() => j(Error(`${n}: pasaron ${s} segundos`)), s * 1000).unref())]);
(async () => {
  await Puente.abrir(); let t = Date.now(); await plazo(Puente.instalar(x => console.log(x)), 240, 'instalar'); if (!await Puente.listo()) throw Error('no quedó instalado'); dice(`Instalado en ${(Date.now() - t) / 1000} s`);
  for (const g of X.VST_GRATIS) if (process.platform == 'win32') await plazo(Puente.gratis(g), 90, g[0]); const L = await plazo(Puente.lista(), 30, 'lista'); dice('Plugins: ' + L.map(x => x.n).join(', ')); let mal = 0;
  for (const [n, midi] of [['DragonflyHallReverb', null], ['OB-Xf', [[1, 144, 60, 100], [2, 128, 60, 0]]]]) {
    let pr; ERR = ''; try {
      const x = L.find(y => y.n == n); if (!x) throw Error('no está en la lista'); const D = Puente.dir, r = (...a) => Puente.r(D, ...a), tr = r('trabajo.json'), av = []; await d.fs.writeFile(tr, JSON.stringify({ ruta: x.ruta, midi, dur: 8, desde: 0, hasta: 4 }), 'utf8'); pr = Puente.proceso(e => av.push(e.ev + (e.error ? ': ' + e.error : '')));
      const c = await plazo(pr.pide('cargar', 'cargado', { trabajo: tr }), 40, 'cargar'); if (!c.inst) { await Puente.escribir(r('canal.wav'), wav()); await plazo(pr.pide('entrada', 'entro', { ruta: r('canal.wav'), en: 0 }), 20, 'entrada'); }
      const v = pr.pide('ventana', 'cerrada'); await new Promise(y => setTimeout(y, 4000)); await d.fs.mkdir(r('estados'), { recursive: true }); const h = await plazo(pr.pide('aplicar', 'hecho', { salida: r('resultado.flac'), estado: r('estados', 'a.bin') }), 40, 'aplicar'); await v; const kb = (await Promise.all(h.partes.map(f => d.fs.readFile(f)))).reduce((a, b) => a + b.length, 0) / 1024; if (h.dur < 7.9 || kb < 50) throw Error(`salió mal: ${h.dur} s, ${kb} KB`); dice(`${n}: carga, abre su ventana y devuelve ${h.dur.toFixed(1)} s de audio (${kb | 0} KB). Avisos: ${av.join(' / ')}`);
    } catch (e) { mal++; console.log(process.env.GITHUB_ACTIONS ? `::error::${n}: ${e.message.replace(/\r?\n/g, ' | ')}. ${ERR.replace(/\r?\n/g, ' | ')}` : `MAL ${n}: ${e.message}`); } finally { pr?.cerrar(); }
  }
  await new Promise(r => setTimeout(r, 1500)); process.exit(mal ? 1 : 0);
})().catch(e => { console.log(process.env.GITHUB_ACTIONS ? `::error::${e.message}` : 'MAL ' + e.message); process.exit(1); });
