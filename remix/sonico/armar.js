// Arma el proyecto oficial en Sónico (servido en localhost:8130, con imp/ adentro) y lo guarda como entrega/remix.zip
const { chromium } = require('playwright'), fs = require('fs');
(async () => { const b = await chromium.launch(), p = await (await b.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 } })).newPage(); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 400)));
await p.goto('http://localhost:8130/index.html'); await p.waitForFunction('globalThis.LISTO'); await p.keyboard.press('Escape');
const plan = JSON.parse(fs.readFileSync('imp/plan.json')); await p.evaluate(x => { globalThis.PLAN = x; }, plan); await p.addScriptTag({ path: __dirname + '/remix.js' }); console.log(await p.evaluate(() => armarRemix()));
const [d] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), p.evaluate(() => { bajarProyecto(); })]); await d.saveAs('entrega/remix.zip'); console.log('zip', fs.statSync('entrega/remix.zip').size / 1e6); await b.close(); })().catch(e => console.log('ROTO', e.message.slice(0, 500)));
