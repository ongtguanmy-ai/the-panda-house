# Checks the microphone paths: real sound, silence, and being interrupted.
import os
from play import *
SOUNDS=os.path.join(os.path.dirname(os.path.abspath(__file__)),'sounds')
with sync_playwright() as p:
    for label,extra in(('speech',[f'--use-file-for-fake-audio-capture={SOUNDS}/speech.wav']),('silence',[f'--use-file-for-fake-audio-capture={SOUNDS}/silence.wav'])):
        b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream',*extra])
        c=b.new_context(viewport={'width':390,'height':844},permissions=['microphone']);g=c.new_page();er=[];g.on('pageerror',lambda e:er.append(str(e)))
        g.goto('http://localhost:8124/check.html');g.click('#test');g.wait_for_timeout(9500);print(label,'| test button:',g.inner_text('#result'))
        g.goto(URL);plan=[{"type":"say","id":"shui"},{"type":"chart"}]
        def fresh():
            g.evaluate("pl=>localStorage.setItem('mh1-big',JSON.stringify({v:1,visit:3,seen:{},phrases:{},plan:pl,step:0,tank:[]}))",plan);g.reload();g.click('.door.big');g.wait_for_selector('.say.wanted');g.wait_for_timeout(300)
        g.evaluate("""()=>{const o=navigator.mediaDevices.getUserMedia}""")
        fresh();g.dispatch_event('.say','click');g.wait_for_timeout(900);print(' live',g.evaluate("document.querySelector('.say').className"));g.screenshot(path=f'/tmp/live-{label}.png')
        if label=='speech':
            g.wait_for_selector('.thing.done',timeout=9000);g.wait_for_selector('.sticker',timeout=12000);print(' heard, moved on')
        else:
            g.wait_for_selector('.say.wanted',timeout=12000);print(' silence: asks again');g.dispatch_event('.say','click');g.wait_for_selector('.sticker',timeout=9000);print(' second press works without a voice')
        fresh();g.dispatch_event('.say','click');g.wait_for_timeout(500)
        g.evaluate("()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}");g.wait_for_timeout(1200)
        g.evaluate("()=>{Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}");g.wait_for_timeout(300)
        print(' after phone lock:',g.evaluate("document.querySelector('.say').className"))
        fresh();g.dispatch_event('.say','click');g.wait_for_timeout(500);g.click('.go-home');g.wait_for_timeout(300);print(' home mid-recording ok',g.is_visible('.doors'),'errors',er);b.close()

    # Faults found in review: each must stay fixed.
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    c=b.new_context(viewport={'width':390,'height':844});g=c.new_page();er=[];g.on('pageerror',lambda e:er.append(str(e)));g.on('dialog',lambda d:d.dismiss())
    g.add_init_script("const f=fetch;window.fetch=(u,...a)=>String(u).includes('welcome')?new Promise(()=>{}):f(u,...a)")
    g.goto(URL);g.click('.door.small');g.wait_for_selector('.solo .thing',timeout=25000);print('hung clip: moves on')
    def put(door,plan):
        g.goto(URL);g.evaluate("([d,pl])=>localStorage.setItem('mh1-'+d,JSON.stringify({v:1,visit:3,seen:{mama:{box:1,last:1,wins:0}},phrases:{},plan:pl,step:0,tank:[]}))",[door,plan]);g.reload();g.click('.door.'+door)
    put('small',[{'type':'find','id':'mama','choices':['mama','shui']}]);g.wait_for_selector('.plate');g.screenshot(path='/tmp/clash.png')
    print('helper is not Mum:',g.evaluate("!document.querySelector('.guide').innerHTML.includes('rx=\"10\" ry=\"15\"')"))
    put('big',[{'type':'phrase','id':'p_woyaoshui'}]);g.wait_for_selector('.bit');g.evaluate("()=>{document.querySelector('.bit[data-id=yao]').click();document.querySelector('.bit[data-id=shui]').click()}");g.wait_for_timeout(250);print('last tile still sounding, say button not yet shown:',g.query_selector('.say') is None);g.wait_for_selector('.say',timeout=5000)
    g.goto(URL);g.click('.grown');g.wait_for_timeout(400);print('one tap stays home:',g.is_visible('.doors'))
    x=g.locator('.grown').bounding_box();g.mouse.move(x['x']+20,x['y']+20);g.mouse.down();g.wait_for_url('**/check.html',timeout=4000);g.mouse.up();print('hold opens grown-ups page')
    g.click('[data-reset=big]');print('one tap keeps progress:',g.evaluate("!!localStorage.getItem('mh1-big')"));g.click('[data-reset=big]');print('second tap clears:',g.evaluate("!localStorage.getItem('mh1-big')"))
    n=g.evaluate("async()=>{let bad=[];for(const b of document.querySelectorAll('[data-en],[data-play],[data-slow]')){const u=b.dataset.en?'en/'+b.dataset.en:'zh/'+(b.dataset.play||b.dataset.slow+'_slow');if(!(await fetch('audio/'+u+'.mp3')).ok)bad.push(u)}return bad}");print('missing clips:',n)
    g.screenshot(path='/tmp/check.png');print('errors',er);b.close()
