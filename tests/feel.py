# How long does a tap feel dead? Real-time sound, slow phone (4x CPU), ordinary mobile network.
import sys,json
from playwright.sync_api import sync_playwright
URL='http://localhost:8124/index.html'
WATCH="""()=>{window.__t=0;window.__log=[];
 addEventListener('pointerdown',()=>{window.__t=performance.now();window.__hit=null},true);
 const see=()=>{if(window.__t&&!window.__hit)window.__hit=performance.now()-window.__t};
 const an=Element.prototype.animate;Element.prototype.animate=function(...x){if(window.__t)see();return an.apply(this,x)};const cr=CanvasRenderingContext2D.prototype.fill;CanvasRenderingContext2D.prototype.fill=function(...x){see();return cr.apply(this,x)};
 new MutationObserver(see).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
}"""
def tap(g,sel):
    b=g.evaluate("s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height}}",sel)
    if not b or b['y']<0: g.touchscreen.tap(195,400);return
    g.touchscreen.tap(b['x']+b['width']/2,b['y']+b['height']/2)
def cls(g): return g.evaluate("()=>document.querySelector('.visit')?.className+'|'+document.querySelectorAll('.bubbles .now~i').length")
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=3,service_workers='block');g=c.new_page()
    if '--hangmic' in sys.argv: g.add_init_script("navigator.mediaDevices.getUserMedia=()=>new Promise(()=>{})")
    cdp=c.new_cdp_session(g);cdp.send('Network.enable');cdp.send('Network.emulateNetworkConditions',{'offline':False,'latency':250,'downloadThroughput':400000,'uploadThroughput':100000});cdp.send('Emulation.setCPUThrottlingRate',{'rate':4})
    def go(name,door,plan,sel,taps=6,gap=700):
        g.goto(URL);g.evaluate("([d,pl])=>localStorage.setItem('mh1-'+d,JSON.stringify({v:1,visit:3,seen:{mama:{box:1,last:1,wins:0},shui:{box:1,last:1,wins:0},pingguo:{box:1,last:1,wins:0}},phrases:{},plan:pl,step:0,tank:[]}))",[door,plan]);g.reload();g.wait_for_selector('.door');g.evaluate(WATCH);tap(g,'.door.'+door);g.wait_for_selector(sel);g.wait_for_timeout(400)
        start=cls(g);out=[];el=0
        for _ in range(taps):
            if cls(g)!=start: break
            g.evaluate("window.__hit=null;window.__t=0");tap(g,sel);g.wait_for_timeout(gap);el+=gap
            h=g.evaluate('window.__hit');out.append('dead' if h is None else f'{h:.0f}ms')
        n=0
        while cls(g)==start and n<150: g.wait_for_timeout(100);n+=1
        print(f'{name:10} taps: {out}  moved on after {(el+n*100)/1000:.1f}s'+(' STUCK' if n>=150 else ''))
    P={"type":"chart"}
    go('riddle','small',[{"type":"riddle","id":"shui","choices":["shui","mama","pingguo"]},P],'[data-id=shui]')
    go('meet','small',[{"type":"meet","id":"shui"},P],'.thing')
    go('find','small',[{"type":"find","id":"shui","choices":["shui","mama"]},P],'[data-id=shui]')
    go('bubbles','small',[{"type":"find","id":"shui","choices":["shui","mama"],"game":"bubbles"},P],'[data-id=shui]')
    go('hide','small',[{"type":"find","id":"shui","choices":["shui","mama"],"game":"hide"},P],'[data-id=shui]')
    go('catch','small',[{"type":"catch","id":"shui","choices":["shui","mama","pingguo"]},P],'.fall[data-id=shui]',12,900)
    go('new word','small',[{"type":"meet","id":"xiangjiao"},P],'.thing')
    go('say','small',[{"type":"say","id":"shui"},P],'.say')
    go('chart','small',[P],'.sticker',2,900)
    b.close()
