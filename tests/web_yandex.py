"""Run against the packaged files with a local SDK test double."""
import zipfile, mimetypes, sys
from web_route import Route, sync_playwright
from web_smoke import ROOT

SDK = """
window.calls = [];
window.events = {};
window.YaGames = {init:async()=>({
    on:(name,fn)=>events[name]=fn,
    features:{LoadingAPI:{ready:()=>calls.push('ready')},
              GameplayAPI:{start:()=>calls.push('start'),stop:()=>calls.push('stop')}},
    adv:{showRewardedVideo:({callbacks})=>window.video=callbacks,
         showFullscreenAdv:({callbacks})=>window.full=callbacks}
})};
"""
package=sys.argv[1] if len(sys.argv)>1 else max((ROOT/'dist').glob('*/YandexGames/b*/*.zip'),key=lambda p:p.stat().st_mtime_ns)
with zipfile.ZipFile(package) as archive, sync_playwright() as pw:
    def serve(route):
        path=route.request.url.split('?')[0].split('/',3)[-1]
        if path=='sdk.js':
            return route.fulfill(body=SDK,content_type='application/javascript')
        name=path.removeprefix('game/') or 'index.html'
        if name not in archive.namelist():
            print('Missing',name)
            return route.abort()
        route.fulfill(body=archive.read(name),content_type=mimetypes.guess_type(name)[0] or 'application/octet-stream')
    browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
    for mobile in [True,False]:
        p=browser.new_page(viewport=dict(width=390,height=844) if mobile else dict(width=1280,height=720),has_touch=mobile,is_mobile=mobile)
        p.route('**/*',serve)
        p.on('pageerror',lambda error:print(error,flush=True))
        p.on('console',lambda msg:print(msg.text[:240],flush=True) if msg.type=='error' else None)
        p.goto('https://ocean.test/game/')
        r=Route(p)
        p.wait_for_function("calls[0]==='ready'",timeout=5000)
        if not mobile:
            r.tap=lambda x,y:p.mouse.click(*r.coords(x,y))
        r.btn('Start')
        p.wait_for_function("calls.includes('start')",timeout=5000)
        p.evaluate('events.game_api_pause()')
        assert r.js('g.hidden && g.dialogs.includes("pause")')
        p.evaluate('events.game_api_resume()')
        r.btn('Resume')
        if mobile:
            r.next('drag',True)
            r.js('g.saves.state.hints=0')
            r.btn('Hint')
            r.btn('Watch')
            p.evaluate('video.onClose()')
            assert r.state()['hints']==0
            r.btn('Hint')
            r.btn('Watch')
            p.evaluate('video.onRewarded();video.onRewarded();video.onClose();video.onClose()')
            assert r.state()['hints']==1
            p.reload()
            r.wait_ready()
            assert r.state()['hints']==1
            r.js('g.saves.state.wins=2')
            r.js('g.saves.state.attempt=null')
            r.js('g.startLevel(1)')
            p.evaluate('full.onError()')
            assert r.js('!!g.board && !g.adBusy && !g.hidden')
        assert not r.errors,r.errors
        print(mobile,p.evaluate('calls'),flush=True)
        p.close()
    browser.close()

