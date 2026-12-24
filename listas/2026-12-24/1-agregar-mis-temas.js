// CREA (O COMPLETA) UNA PLAYLIST DE YOUTUBE CON LOS TEMAS EN ORDEN
// Uso: abrí https://www.youtube.com en Chrome con tu cuenta, F12 -> pestaña "Console",
// pegá TODO este archivo y apretá Enter. Correlo UNA sola vez.
// Qué hace: usa la misma API interna que usa YouTube al tocar "Guardar -> Nueva playlist".
// Solo habla con youtube.com y solo crea/completa esta playlist.
(async () => {
  const TITLE = "Download";
  const PRIVACY = "UNLISTED";         // UNLISTED = solo con el link | PRIVATE | PUBLIC
  const APPEND_TO = (() => { const t = prompt('Pegá el link de tu playlist Download:') || ''; return (t.match(/[?&]list=([A-Za-z0-9_-]+)/) || [])[1]; })();     // null = crea una playlist nueva | "PLxxxx" = agrega a esa playlist
  const IDS = ["gkZboEM7pGY", "Ek0yBEduXo8", "bBI88V4PzH8", "xnClD8fuJgA", "vySSmnRincg", "AUU1UD-tuzA", "0vp4euT6XiQ", "ejdu0Kc61qI", "PjQ6I7hkQmM", "CZteM22deZA", "mwwFnnlrUN4", "etsPvJgN52c", "Bevbsm9TZXg", "rFAa0bf7ksQ", "0PmqGJUfUCk", "EOmTHzPg9z0", "KJiqDy3b9Pk", "4v2SXG_fkWg", "2u0qqQo5DgM", "od_KY_hjdtI", "CRTc6xbRxPA", "I5f1blZD85s", "j0xArjJ2NG0", "zQU068IyFo0", "03nbWun05-Q", "OedcWlhykr0", "JoxT-ib2YxU", "bz0Do27kmhY", "y2cxmTK2v8U", "c7s9eKDQn9c", "OydqbnpQbt4", "3l1T81ondR8", "iKwmHPkiW3A", "x_AWHiEFEBI", "Yxql520Hsdc", "RJW_EuR3JKw", "8w2AWTBUBz8", "hCoiu1RiV-0", "gbHF1KQj07c", "qb2S6o17gYA", "pQLvIqdW5OQ", "Vb8Ufk6Ie7k", "BEkiJR6NOwQ", "H0ZScwMb8TY", "MjuREkqf5ls", "W0NycUoJZII", "KGzIXnSXg_A", "wtzDzCZxvJg", "KTvQPeGRo1k", "myi2PtmE3c4", "ZW8f_i3tMeQ", "MhQbJsCAvcA", "MncaHsN7T4M", "jCYu8nzdhjU", "PQI3ITVGFvw", "tDKjldapE04", "ADFTM5nftpk", "FcsA5is1aUo", "5imGcKeX-aU", "lFBbZPwz8Kc", "fg8pyoTSL6Y", "IjLpUu5GmO8", "XiMrrleH_hI", "QLnl8ECZVhk", "Uc7irSvQm6Y", "Qy3buGJhNxI", "rWaDav0Ytao"];                 // 67 videos, en orden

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
