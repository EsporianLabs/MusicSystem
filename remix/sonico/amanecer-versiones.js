const { abrir, bajar } = require('./comun'), fs = require('fs'), cual = process.argv[2];
(async () => { const [b, p] = await abrir('v5/riff.zip'); console.log(await p.evaluate(async ([cual, R]) => {
  const T = n => P.pistas.find(q => q.n == n), I = n => LISTA().find(x => x.n == n), D = x => JSON.parse(JSON.stringify(x)), comp = c => (c - 1) * 4, log = [];
  const pone = async (q, n) => { await ponerInst(q, I(n)); if (q.inst.sonido != n) throw Error(q.n + ' no cambió'); log.push(`${q.n}: ${n} gan ${q.inst.p.gan} afin ${q.inst.p.afin}`); };
  // copia de una pista con solo algunos clips; ids nuevos para los efectos y sus curvas
  const doble = (q, n, f) => { const z = D(q), m = {}; z.id = uid() + uid(); z.n = n; delete z.antes; for (const e of z.fx) { m[e.id] = uid(); e.id = m[e.id]; } z.auto = Object.fromEntries(Object.entries(z.auto).map(([k, v]) => { const [a, r] = k.split('.'); return [m[a] ? m[a] + '.' + r : k, v]; })); z.clips = z.clips.filter(f).map(c => ({ ...c, id: uid(), era: undefined })); P.pistas.splice(P.pistas.indexOf(q) + 1, 0, z); return z; };
  const en = (a, b) => c => c.ini >= comp(a) - .1 && c.ini < comp(b) - .1, fx = (q, t) => q.fx.find(f => f.tipo == t), db = (q, d) => q.vol = dbFader(faderDb(q.vol) + d);
  if (cual == 'electrica') {
    P.n = 'Deléctrico - Amanecer (eléctrica y vientos)';
    // la distorsionada: solo las dos notas de abajo de cada ataque, para que no sea una pasta; el instrumento ya viene distorsionado
    const gd = T('Guitarra distorsionada'); for (const c of gd.clips) { const S = {}; for (const n of c.notas) (S[n[0]] ||= []).push(n); c.notas = Object.values(S).flatMap(L => L.sort((a, b) => a[2] - b[2]).slice(0, 2)); delete c.era; } await pone(gd, 'Guitarra eléctrica con distorsión'); fx(gd, 'saturacion').p.drive = 10; fx(gd, 'saturacion').p.sal = 0; { const q = fx(gd, 'eq').p; q.g3 = -5; q.f3 = 2800; q.q3 = .7; } gd.inst.p.gan -= 8;
    await pone(T('Colchón cálido'), 'Guitarra infinita'); await pone(T('Chelos'), 'Corno francés'); await pone(T('Voces del final'), 'Flauta traversa');
    const te = T('Tema'), t2 = doble(te, 'Tema, guitarra que canta', en(129, 200)); te.n = 'Tema, flauta'; te.color = '#8fc1b5'; await pone(te, 'Flauta traversa'); await pone(t2, 'Guitarra eléctrica con distorsión'); t2.inst.p.afin = -12; t2.envA = Math.max(t2.envA, .42); t2.envB = .4; db(te, 1); db(t2, 4); db(T('Chelo que canta'), 5); { const q = fx(t2, 'eq') || (t2.fx.push(nuevoFx('eq')), fx(t2, 'eq')); q.p.f4 = 5500; q.p.g4 = -3; q.p.g3 = -2; q.p.f3 = 3000; log.push(JSON.stringify(q.p)); } for (const c of te.clips) if (c.ini >= comp(129)) c.n = 'Tema, octava arriba';
    const ch = T('Chelo que canta'), qb = doble(ch, 'Trompeta del quiebre', en(113, 129)); ch.n = 'Guitarra que canta'; ch.clips = ch.clips.filter(c => !en(113, 129)(c)); await pone(qb, 'Trompeta con sordina'); qb.envA = .45; qb.envB = .35;
    // llamados de flauta: aparecen en la entrada y el groove, y despiden el tema
    const ll = doble(te, 'Llamados de flauta', () => false); await pone(ll, 'Flauta de bambú'); ll.envA = .5; ll.envB = .5; ll.vol = dbFader(faderDb(te.vol) - 5); ll.auto = {}; const L1 = [[0, 1.5, 74, 84], [1.5, .5, 76, 70], [2, 2.5, 69, 80]], L2 = [[0, 1.5, 72, 82], [2, 1.5, 69, 74], [4, 3, 67, 70]];
    for (const [c, N, n] of [[13, L1, 'Llamado'], [15, L2, 'Respuesta'], [21, L1, 'Llamado'], [23, L2, 'Respuesta'], [31, L1, 'Llamado'], [163, L1, 'Llamado'], [167, L2, 'Respuesta'], [171, L1, 'Despedida']]) ll.clips.push(clipNotas(comp(c), 8, N, 8, n)); ll.clips.forEach(c => c.id = uid());
  } else {
    P.n = 'Deléctrico - Amanecer (club, a lo Hansen)'; P.bpm = 122;
    // guitarra: la grabación de verdad al frente
    alOriginal(T('Guitarra')); const g = T('Guitarra'); db(g, 1.5); alOriginal(T('Guitarra distorsionada')); db(T('Guitarra distorsionada'), -4);
    // bajo a contratiempo que sigue los acordes del riff, con cuerpo de bajo eléctrico encima del sub
    const RA = [38, 29, 36, 31], RC = [38, 29, 31, 38], pat = Q => Q.flatMap((r, c) => [0, 1, 2, 3].flatMap(k => { const b = c * 4 + k, N = [[b + .5, .42, r, k == 3 ? 118 : 124]]; if (k == 1 || k == 3) N.push([b + .25, .2, r, 78]); if (k == 3) N.push([b + .75, .22, c == 3 ? 36 : r + (r < 38 ? 12 : 0), 100]); else N.push([b + .75, .2, r, 70]); return N; }).sort((a, b) => a[0] - b[0]));
    const ba = T('Bajo'); ba.clips = [[17, 12, RA], [29, 4, RA], [33, 4, RC], [37, 4, RC], [41, 8, RC], [49, 8, RC], [81, 16, RA], [97, 8, RC], [105, 8, RA], [113, 8, RA], [129, 8, RA], [137, 16, RC], [153, 8, RA], [161, 12, RA]].map(([a, l, r]) => ({ ...clipNotas(comp(a), l * 4, pat(r), 16, r == RA ? 'Bajo, vuelta del riff' : 'Bajo, vuelta de la voz'), id: uid() }));
    // que el quiebre no baje el bajo ni el bombo: ahí la pista sigue
    const plano = (q, a, z, v) => { const A = q.auto.vol; if (!A) return; const V = v ?? valorEn(A, comp(a) - .5), W = valorEn(A, comp(z) + .5); q.auto.vol = [...A.filter(x => x[0] < comp(a) - .01 || x[0] > comp(z) + .01), [comp(a), V], [comp(z) - .4, V], [comp(z), W]].sort((x, y) => x[0] - y[0]); };
    const be = doble(ba, 'Bajo eléctrico', () => true); await pone(be, 'Bajo eléctrico'); const eb = fx(be, 'eq'); eb.p.hp = 90; db(be, -5); 
    for (const n of ['Kick', 'Platillos', 'Palmas']) { const q = T(n), m = q.clips.find(c => c.ini == comp(81)); q.clips.push({ ...D(m), id: uid(), ini: comp(113), dur: 28 }); q.clips.sort((a, b) => a.ini - b.ini); plano(q, 113, 121); } for (const q of [ba, be]) plano(q, 113, 121);
    // percusión de mano, seca, de principio a fin
    const pe = T('Percusión (audio)'); pe.clips = pe.clips.filter(c => c.ini < comp(57)); const cg = nuevaPista('audio', 'Congas y maderas', { grupo: T('Ritmo').id, color: T('Ritmo').color, vol: dbFader(-13), pan: 0 }), lp = (id, a, l) => { const s = Banco.info(id), c = clipAudio ? clipAudio(comp(a), s) : null; return c; };
    P.pistas.splice(P.pistas.indexOf(pe) + 1, 0, cg); for (const id of ['loops-de-percusion-congas-latinas', 'loops-de-percusion-shaker-con-swing']) { const s = Banco.info(id); ficha(s); } for (const [a, l] of [[9, 48], [81, 39.5], [129, 40]]) cg.clips.push(nuevoClip(comp(a), { n: 'Congas', audio: 'loops-de-percusion-congas-latinas', modo: 'tiempo', dur: l * 4, largo: 4, semis: 0, gan: 0, fi: 0, fo: 0 })); cg.fx.push(nuevoFx('eq', { hp: 180, g4: -2, f4: 8000 }));
    // menos cine, menos capas
    for (const n of ['Impactos', 'Platillos al revés', 'Soplos y cine', 'Voces del final', 'Transiciones 2', 'Golpes y tambores', 'Guitarra del quiebre', 'Pluck cálido', 'Chelos']) T(n).mudo = true; T('Subidas y bajadas').clips = T('Subidas y bajadas').clips.filter(c => [73, 77, 93, 109, 125, 149].some(x => Math.abs(c.ini - comp(x)) < .1));
    // el quiebre corto es groove con voz y riff: ahí se callan el piano y el chelo; el tema queda para el segundo drop, tocado por un sinte
    for (const n of ['Piano íntimo', 'Chelo que canta']) T(n).clips = T(n).clips.filter(c => c.ini < comp(80)); const te = T('Tema'); te.clips = te.clips.filter(c => c.ini >= comp(129)); await pone(te, 'Lead melancólico'); te.n = 'Lead del segundo drop'; db(te, -2);
    // voz seca y al centro
    const v = T('Voz'), es = fx(v, 'espacio'); if (es) es.p.ape = .25; db(v, 1.5); for (const k of ['envA', 'envB']) { v[k] *= .75; if (v.auto[k]) v.auto[k] = v.auto[k].map(x => [x[0], x[1] * .75, ...x.slice(2)]); }
    db(T('Platillos'), -1.5); db(T('Colchón cálido'), -2); db(T('Arpegio'), -1.5);
    // los medios un poco atrás en el máster
    P.maestro.fx.unshift(nuevoFx('eq', { g1: 2.5, f1: 50, g2: -2, f2: 1300, q2: .6, g4: -1, f4: 9000 }));
  }
  P.id = uid() + uid(); await Banco.preparar(P); cambio('Versión nueva'); return log.join('\n') + '\n' + P.pistas.map(q => q.n + (q.mudo ? ' (M)' : '')).join(', ');
}, [cual, null])); await p.evaluate(() => { UI.ajustar?.(); redibujar(); }); await p.waitForTimeout(500); await p.screenshot({ path: `v5/${cual}.png` }); await bajar(p, `v5/${cual}.zip`); await b.close(); })();
