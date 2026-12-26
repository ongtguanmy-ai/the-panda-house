# Writes the offline file list, icons and both packages. Run after any change.
import hashlib,os,json,shutil,subprocess,sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
os.makedirs('icons',exist_ok=True)
if not os.path.exists('icons/icon-512.png') or '--icons' in sys.argv:
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']);g=b.new_page(viewport={'width':512,'height':512})
        g.goto('http://localhost:8123/index.html')
        g.evaluate("""async()=>{const S=await import('/js/scenes.js');document.body.innerHTML='<div style="position:fixed;inset:0;background:#2a4fa3;overflow:hidden">'+S.panda({who:'mama'})+'</div>';const t=document.querySelector('svg');t.style.cssText='position:absolute;width:640px;left:-60px;top:30px'}""")
        g.screenshot(path='icons/icon-512.png');b.close()
    for s in (192,180): subprocess.run(f'ffmpeg -v error -y -i icons/icon-512.png -vf scale={s}:{s}:flags=lanczos icons/icon-{s}.png',shell=True,check=True)
# One sound file per room for the newer words, plus an index of where each clip sits.
import re
src=open('js/words.js').read()
where=dict(re.findall(r"id: '(\w+)', hanzi: [^}]*?place: '(\w+)'",src))
for pid,tiles in re.findall(r"id: '(p_\w+)', tiles: \[([^\]]*)\]",src): where[pid]=where[re.findall(r'\w+',tiles)[-1]]
packs={}
for lang in ('zh','en'):
    for f in sorted(os.listdir(f'clips/{lang}')):
        stem=f[:-4]; key=re.sub('_slow$','',stem)
        packs.setdefault(where.get(key,'extra'),{})[f'{lang}/{stem}']=open(f'clips/{lang}/{f}','rb').read()
index={}
for name,clips in packs.items():
    at=0; index[name]={}
    with open(f'audio/{name}.bin','wb') as out:
        for k,b in clips.items(): out.write(b); index[name][k]=[at,len(b)]; at+=len(b)
open('js/packs.js','w').write('// Made by tools/build.py: where each clip sits in its room\'s sound file [start, length].\nexport const PACKS = {\n'+',\n'.join(f"  {json.dumps(n)}: {{\n"+',\n'.join(f'    {json.dumps(k)}: {json.dumps(v)}' for k,v in c.items())+'\n  }' for n,c in index.items())+',\n};\n')
json.dump({"name":"The Panda House","short_name":"Panda House","start_url":"./index.html","scope":"./","display":"standalone","background_color":"#2a4fa3","theme_color":"#2a4fa3","icons":[{"src":f"icons/icon-{s}.png","sizes":f"{s}x{s}","type":"image/png"} for s in (192,512)]},open('manifest.webmanifest','w'),indent=1)
files=['index.html','check.html','style.css','manifest.webmanifest']
for d in ('js','fonts','icons','audio'):
    for r,_,fs in sorted(os.walk(d)): files+=[os.path.join(r,f) for f in sorted(fs)]
h=hashlib.sha256()
for f in files: h.update(f.encode()+open(f,'rb').read())
open('sw.js','w').write(f"""// Made by tools/build.py. Keeps every file on the device so the game runs without internet.
const CACHE = 'panda-{h.hexdigest()[:12]}';
const FILES = {json.dumps([f for f in files if 'LICENSE' not in f and 'OFL' not in f])};
self.addEventListener('install', (e) => e.waitUntil((async () => {{
  const cache = await caches.open(CACHE);
  await Promise.all(FILES.map(async (f) => {{
    const r = await fetch(f, {{ cache: 'reload' }});
    if (!r.ok) throw new Error(f);
    // Copied so that a host's redirect cannot stop a page opening offline.
    await cache.put(f, new Response(await r.blob(), {{ headers: {{ 'Content-Type': r.headers.get('Content-Type') || '' }} }}));
  }}));
  await self.skipWaiting();
}})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {{
  for (const k of await caches.keys()) if (/^(tapir|panda)-/.test(k) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
}})()));
self.addEventListener('fetch', (e) => {{
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  let path = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (e.request.mode === 'navigate') path = /^check/.test(path) ? 'check.html' : 'index.html';
  e.respondWith(caches.open(CACHE).then((c) => c.match(path)).then((hit) => hit || fetch(e.request)));
}});
""")
open('_headers','w').write("""/*
  Content-Security-Policy: default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; media-src 'self' blob:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
  Permissions-Policy: microphone=(self), camera=(), geolocation=()
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Robots-Tag: noindex
/sw.js
  Cache-Control: no-cache
""")
shutil.rmtree('dist',ignore_errors=True);os.makedirs('dist')
for f in files+['sw.js','_headers']:
    os.makedirs(os.path.dirname('dist/'+f) or 'dist',exist_ok=True);shutil.copy(f,'dist/'+f)
if os.path.exists('panda-house-netlify.zip'): os.remove('panda-house-netlify.zip')
shutil.make_archive('panda-house-netlify','zip','dist')
print(len(files),'files',os.path.getsize('panda-house-netlify.zip')//1024,'KB')
