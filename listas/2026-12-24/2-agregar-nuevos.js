// CREA (O COMPLETA) UNA PLAYLIST DE YOUTUBE CON LOS TEMAS EN ORDEN
// Uso: abrí https://www.youtube.com en Chrome con tu cuenta, F12 -> pestaña "Console",
// pegá TODO este archivo y apretá Enter. Correlo UNA sola vez.
// Qué hace: usa la misma API interna que usa YouTube al tocar "Guardar -> Nueva playlist".
// Solo habla con youtube.com y solo crea/completa esta playlist.
(async () => {
  const TITLE = "Download";
  const PRIVACY = "UNLISTED";         // UNLISTED = solo con el link | PRIVATE | PUBLIC
  const APPEND_TO = (() => { const t = prompt('Pegá el link de tu playlist Download:') || ''; return (t.match(/[?&]list=([A-Za-z0-9_-]+)/) || [])[1]; })();     // null = crea una playlist nueva | "PLxxxx" = agrega a esa playlist
  const IDS = ["hz1ID2oxUyc", "F1QHIzzI59c", "XPsdfbej6PE", "zeYnNN1i3UE", "vnQ37g3lCLM", "BK7o059a460", "HTpu8XxA_C4", "ZSVFD9mIVOA", "JE63vMzb3UE", "a3Idt75jxp8", "58vZujx6Amg", "HmtVq0KsLuE", "gQmCqKxu-Y0", "bFCUELL9A70", "Mv4cPlxho04", "GGICxvPJUQA", "Sdn3lTE15VE", "BplYOLs9NSQ", "7e5Wq7aRzXM", "UQ1dMprP8HY", "q8uXJBG7yR4", "aA_cOQWpaFM", "KsE9iXoXB6s", "exI40Lqyd0k", "llxIRipNIes", "ClrfXUbIQ8Q", "RZ7PLNDbUNM", "_PUICvXxI1g", "SIRtO-IctX8", "q4onY9lVTM8", "Vsig3_e3CXw", "mxGMfKtqi8o", "5-6IWjpuqAM", "zLy--cFj6W0"];                 // 34 videos, en orden

  if (!APPEND_TO) { console.error('Falta el link de la playlist (tiene que tener list=...). No se tocó nada.'); return; }
  if (!location.hostname.endsWith('youtube.com') || !window.ytcfg) { console.error('Abrí https://www.youtube.com y corré esto ahí.'); return; }
  const cfg = window.ytcfg, context = cfg.get('INNERTUBE_CONTEXT');
  const sapisid = (document.cookie.match(/(?:^|;\s*)SAPISID=([^;]+)/) || document.cookie.match(/(?:^|;\s*)__Secure-3PAPISID=([^;]+)/) || [])[1];
  if (!sapisid) { console.error('No estás logueado en YouTube en este navegador.'); return; }
  const sha1 = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('');
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function call(path, body) {
    const ts = Math.floor(Date.now() / 1000), o = 'https://www.youtube.com';
    const r = await fetch(`/youtubei/v1/${path}?prettyPrint=false`, { method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'Authorization': `SAPISIDHASH ${ts}_${await sha1(`${ts} ${sapisid} ${o}`)}`,
                 'X-Origin': o, 'X-Goog-AuthUser': String(cfg.get('SESSION_INDEX') || 0) },
      body: JSON.stringify({ context, ...body }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`${path} HTTP ${r.status}: ${JSON.stringify(j).slice(0, 300)}`);
    return j;
  }
  const add = (pid, ids) => call('browse/edit_playlist', { playlistId: pid, actions: ids.map(v => ({ action: 'ACTION_ADD_VIDEO', addedVideoId: v })) });
  function collectIds(obj, out, tokens) {
    if (!obj || typeof obj !== 'object') return;
    if (obj.playlistVideoRenderer) { out.add(obj.playlistVideoRenderer.videoId); return; }
    if (obj.continuationItemRenderer) { const t = obj.continuationItemRenderer.continuationEndpoint?.continuationCommand?.token; if (t) tokens.push(t); return; }
    for (const k in obj) collectIds(obj[k], out, tokens);
  }

  let pid, todo, ok = 0;
  if (APPEND_TO) {
    // completar una playlist existente: saltea los temas que ya están
    pid = APPEND_TO;
    const have = new Set(), tokens = [];
    collectIds(await call('browse', { browseId: 'VL' + pid }), have, tokens);
    while (tokens.length) { const nt = []; collectIds(await call('browse', { continuation: tokens.shift() }), have, nt); tokens.push(...nt); }
    todo = IDS.filter(v => !have.has(v));
    console.log(`La playlist ya tiene ${have.size} videos. Agrego ${todo.length} nuevos.`);
  } else {
    const created = await call('playlist/create', { title: TITLE, privacyStatus: PRIVACY, videoIds: [IDS[0]] });
    pid = created.playlistId;
    if (!pid) { console.error('No se pudo crear la playlist:', created); return; }
    console.log('Playlist creada:', pid);
    ok = 1; todo = IDS.slice(1);
  }

  const failed = [];
  for (let i = 0; i < todo.length; i += 25) {
    const chunk = todo.slice(i, i + 25);
    try {
      const r = await add(pid, chunk);
      if (r.status && r.status !== 'STATUS_SUCCEEDED') throw new Error(r.status);
      ok += chunk.length;
    } catch (e) {
      for (const v of chunk) { try { await add(pid, [v]); ok++; } catch (e2) { failed.push(v); } await sleep(300); }
    }
    console.log(`Agregados ${ok}/${APPEND_TO ? todo.length : IDS.length}`);
    await sleep(700);
  }
  console.log(`%cLISTO: ${ok} temas agregados. Link: https://www.youtube.com/playlist?list=${pid}`, 'font-size:16px;color:green');
  if (failed.length) console.warn('No se pudieron agregar (bloqueados en tu país o borrados):\n' + failed.map(v => 'https://youtu.be/' + v).join('\n'));
  if (APPEND_TO) console.log('Si querés que los nuevos queden en su lugar y no al final, corré después el script de ordenar.');
})();
