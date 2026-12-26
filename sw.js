// Made by tools/build.py. Keeps every file on the device so the game runs without internet.
const CACHE = 'panda-e4f14a7bd0d0';
const FILES = ["index.html", "check.html", "style.css", "manifest.webmanifest", "js/alive.js", "js/app.js", "js/audio.js", "js/packs.js", "js/record.js", "js/scenes.js", "js/session.js", "js/words.js", "fonts/andika-latin-400-normal.woff2", "fonts/andika-latin-700-normal.woff2", "fonts/andika-latin-ext-400-normal.woff2", "fonts/andika-latin-ext-700-normal.woff2", "fonts/wenkai.woff2", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "audio/art.bin", "audio/bathroom.bin", "audio/beach.bin", "audio/bedroom.bin", "audio/cafe.bin", "audio/door.bin", "audio/extra.bin", "audio/garden.bin", "audio/kitchen.bin", "audio/market.bin", "audio/playroom.bin", "audio/school.bin", "audio/zoo.bin", "audio/en/baba.mp3", "audio/en/catch.mp3", "audio/en/chi.mp3", "audio/en/fan.mp3", "audio/en/find.mp3", "audio/en/gege.mp3", "audio/en/he.mp3", "audio/en/hooray.mp3", "audio/en/kaimen.mp3", "audio/en/mama.mp3", "audio/en/meet.mp3", "audio/en/meimei.mp3", "audio/en/mianbao.mp3", "audio/en/night.mp3", "audio/en/nihao.mp3", "audio/en/niunai.mp3", "audio/en/order.mp3", "audio/en/p_gegekaimen.mp3", "audio/en/p_nihaomama.mp3", "audio/en/p_wobuyaomianbao.mp3", "audio/en/p_woyaochipingguo.mp3", "audio/en/p_woyaoshui.mp3", "audio/en/p_xiexiebaba.mp3", "audio/en/peek.mp3", "audio/en/pingguo.mp3", "audio/en/pop.mp3", "audio/en/say.mp3", "audio/en/saynomic.mp3", "audio/en/shui.mp3", "audio/en/welcome.mp3", "audio/en/wow.mp3", "audio/en/xiexie.mp3", "audio/en/yao.mp3", "audio/en/youdidit.mp3", "audio/en/zaijian.mp3", "audio/zh/baba.mp3", "audio/zh/baba_slow.mp3", "audio/zh/bu.mp3", "audio/zh/bu_slow.mp3", "audio/zh/chi.mp3", "audio/zh/chi_slow.mp3", "audio/zh/fan.mp3", "audio/zh/fan_slow.mp3", "audio/zh/gege.mp3", "audio/zh/gege_slow.mp3", "audio/zh/he.mp3", "audio/zh/he_slow.mp3", "audio/zh/kaimen.mp3", "audio/zh/kaimen_slow.mp3", "audio/zh/mama.mp3", "audio/zh/mama_slow.mp3", "audio/zh/meimei.mp3", "audio/zh/meimei_slow.mp3", "audio/zh/mianbao.mp3", "audio/zh/mianbao_slow.mp3", "audio/zh/nihao.mp3", "audio/zh/nihao_slow.mp3", "audio/zh/niunai.mp3", "audio/zh/niunai_slow.mp3", "audio/zh/p_gegekaimen.mp3", "audio/zh/p_gegekaimen_slow.mp3", "audio/zh/p_nihaomama.mp3", "audio/zh/p_nihaomama_slow.mp3", "audio/zh/p_wobuyaomianbao.mp3", "audio/zh/p_wobuyaomianbao_slow.mp3", "audio/zh/p_woyaochipingguo.mp3", "audio/zh/p_woyaochipingguo_slow.mp3", "audio/zh/p_woyaoshui.mp3", "audio/zh/p_woyaoshui_slow.mp3", "audio/zh/p_xiexiebaba.mp3", "audio/zh/p_xiexiebaba_slow.mp3", "audio/zh/pingguo.mp3", "audio/zh/pingguo_slow.mp3", "audio/zh/shui.mp3", "audio/zh/shui_slow.mp3", "audio/zh/wo.mp3", "audio/zh/wo_slow.mp3", "audio/zh/xiexie.mp3", "audio/zh/xiexie_slow.mp3", "audio/zh/yao.mp3", "audio/zh/yao_slow.mp3", "audio/zh/zaijian.mp3", "audio/zh/zaijian_slow.mp3"];
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await Promise.all(FILES.map(async (f) => {
    const r = await fetch(f, { cache: 'reload' });
    if (!r.ok) throw new Error(f);
    // Copied so that a host's redirect cannot stop a page opening offline.
    await cache.put(f, new Response(await r.blob(), { headers: { 'Content-Type': r.headers.get('Content-Type') || '' } }));
  }));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (/^(tapir|panda)-/.test(k) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  let path = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (e.request.mode === 'navigate') path = /^check/.test(path) ? 'check.html' : 'index.html';
  e.respondWith(caches.open(CACHE).then((c) => c.match(path)).then((hit) => hit || fetch(e.request)));
});
