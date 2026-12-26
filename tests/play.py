# Plays whole visits in a real browser. Usage: play.py [mic|refused|nomic|nostore|offline|messy]
import sys,json
from playwright.sync_api import sync_playwright
URL='http://localhost:8124/index.html'
FAST="""(()=>{const st=setTimeout;window.setTimeout=(f,ms,...a)=>st(f,ms>5000?ms:ms/6,...a);
const s=AudioBufferSourceNode.prototype.start;window.__playing=0;window.__max=0;window.__n=0;
AudioBufferSourceNode.prototype.start=function(...a){this.playbackRate.value=6;window.__playing++;window.__n++;window.__max=Math.max(window.__max,window.__playing);const off=()=>{if(!this.__o){this.__o=1;window.__playing--}};this.addEventListener('ended',off);const z=this.stop;this.stop=(...b)=>{off();return z.apply(this,b)};return s.apply(this,a)}})()"""
def visit(g,door,miss=0,shots=None,messy=False,room=None):
    g.click(f'.door.{door}'); g.wait_for_selector('.visit',timeout=20000)
    if g.query_selector('.rooms'): g.wait_for_timeout(150); r=f".room[data-room={room or 'garden'}]"; (None if g.query_selector(r) else g.click('.flip')); g.click(r); g.wait_for_selector('.stage',timeout=20000)
    seen=[];last=None;n=0
    for _ in range(4000):
        k=g.evaluate("""()=>{const v=document.querySelector('.visit');if(document.querySelector('.night'))return 'night';if(!v)return '';
          const s=JSON.parse(localStorage.getItem('mh1-'+localStorage.getItem('mh1-door'))||'null');return v.className+'|'+(s?s.step:document.querySelectorAll('.bubbles .on,.bubbles .now').length)}""")
        if k=='night': seen.append('night');break
        if k!=last and k:
            seen.append(k);last=k;missed=0
            if shots:
                g.wait_for_timeout(260);g.screenshot(path=f'{shots}-{len(seen):02d}.png')
        g.evaluate("""([miss,messy])=>{const q=s=>document.querySelector(s),c=e=>e&&e.click();
          const st=(()=>{try{return JSON.parse(localStorage.getItem('mh1-'+localStorage.getItem('mh1-door')))}catch{return null}})();
          const v=q('.visit');if(!v)return;const t=st?.plan?.[st.step];
          if(messy&&Math.random()<.5){document.querySelectorAll('.thing,.plate,.bit,.sticker,.guide,.say,.side,.fall,.pick,.coins').forEach(c);return}
          if(v.classList.contains('solo'))c(q('.thing'));
          else if(v.classList.contains('play')){if(q('.coins'))c(q('.coins'));else{const i=document.querySelectorAll('.basket .on').length;const r=t?.rounds?.[i];const b=[...document.querySelectorAll('.pick:not(.gone)')];c(miss&&Math.random()<.3?b[0]:b.find(x=>x.dataset.id===r?.id))}}
          else if(v.classList.contains('find')){const p=[...document.querySelectorAll('.plate')];const bad=p.find(x=>x.dataset.id!==t?.id);
             if(miss&&!v.dataset.m){v.dataset.m=1;c(bad)}else c(t?p.find(x=>x.dataset.id===t.id):p[Math.floor(Math.random()*p.length)])}
          else if(v.classList.contains('catching')){c(q('.fall[data-id="'+t?.id+'"]')||q('.fall'))}
          else if(q('.bits')){const b=[...document.querySelectorAll('.bit:not(.used)')];c(b[Math.floor(Math.random()*b.length)])}
          else if(q('.say.wanted'))c(q('.say'));
          else if(q('.sticker'))c(q('.sticker'))}""",[miss,messy])
        g.wait_for_timeout(60)
    else: raise SystemExit(f'STUCK at {last}')
    return seen
def run(mode,p):
    args=['--no-sandbox','--autoplay-policy=no-user-gesture-required']
    if mode in('mic','offline'): args+=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=args)
    for door in('small','big'):
        c=b.new_context(viewport={'width':390,'height':844},permissions=['microphone'] if mode in('mic','offline') else [])
        g=c.new_page();errs=[];g.on('pageerror',lambda e:errs.append(str(e)));g.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
        g.add_init_script(FAST)
        if mode=='nomic': g.add_init_script("Object.defineProperty(navigator,'mediaDevices',{value:undefined})")
        if mode=='nostore': g.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('no')}})")
        g.goto(URL)
        if mode=='nostore':
            g.click(f'.door.{door}');g.wait_for_selector('.solo .thing',timeout=20000);print(mode,door,'plays, errors',errs);continue
        if mode=='offline': g.wait_for_selector('#offline:not([hidden])',timeout=20000);c.set_offline(True);g.reload()
        for v in range(10):
            s=visit(g,door,miss=v==1,messy=mode=='messy',room=['door','kitchen','kitchen','market','market','cafe','zoo','zoo','bedroom','bedroom'][v]);g.click('.big-home')
            st=json.loads(g.evaluate(f"localStorage.getItem('mh1-{door}')"))
            print(mode,door,'visit',v+1,[x.split()[2] for x in s if ' play ' in x],len(s)-1,'steps, words met',len(st['seen']),'stars',st['stars'],'stickers',st['stickers'])
        print('  clips',g.evaluate('window.__n'),'most at once',g.evaluate('window.__max'),'errors',errs)
        c.close()
    b.close()
if __name__=='__main__':
    with sync_playwright() as p:
        for m in (sys.argv[1:] or['mic','refused','nomic','nostore','offline','messy']): run(m,p)
