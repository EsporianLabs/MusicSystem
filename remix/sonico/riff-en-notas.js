// Pasa las dos pistas de guitarra a notas: los bloques de 4 compases que se repiten quedan como un solo patrón en vuelta
const NOMB = { 0: 'Riff', 1: 'Riff, variación 1', 2: 'Riff, variación 2', 3: 'Riff B', 4: 'Riff B, vuelta', 5: 'Riff, remate', 6: 'Riff del quiebre', 7: 'Riff, corte', 8: 'Riff C', 9: 'Riff C, vuelta', 10: 'Riff D', 11: 'Riff D, vuelta' };
async function riffANotas(R, B, limpia, dist) {
  for (const [n, I] of [['Guitarra', limpia], ['Guitarra distorsionada', dist]]) { const q = P.pistas.find(x => x.n == n), niv = await nivelAudio(q), S = [];
    for (const c of q.clips) { const bl = B[c.audio]; let b = c.off, t = c.ini; const fin = c.off + c.dur; while (b < fin - .01) { const i = Math.min(bl.length - 1, Math.floor(b / 16 + 1e-6)), k = bl[i], j0 = b - i * 16; let z = i + 1; while (z < bl.length && bl[z] == k && z * 16 < fin - .01) z++; const e = Math.min(fin, z >= bl.length ? fin : z * 16), { audio, modo, semis, gan, fi, fo, largo, lini } = c; S.push({ id: uid(), n: NOMB[k], ini: t, dur: e - b, off: j0, largo: 16, notas: R[k].map(x => [...x]), era: { audio, modo, semis, gan, fi: 0, fo: 0, largo, lini, off: b - j0 } }); t += e - b; b = e; } }
    // alOriginal suma c.off a era.off, por eso arriba va restado
    const x = LISTA().find(y => y.n == I), inst = x.i(), N = S.flatMap(c => c.notas); inst.p.afin = 0; const m = await nivelInst(q, inst, N); inst.p.gan = +limita(inst.p.gan + niv - m, -24, 12).toFixed(1); q.clips = S; q.tipo = 'notas'; q.inst = inst; }
}
