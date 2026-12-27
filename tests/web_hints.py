"""Exercise hint controls and actual Cocos nodes in the isolated level picker."""
from web_preview import Embedded
from web_smoke import ROOT, sync_playwright

def check(p):
    p.context.set_offline(True)
    p.goto((ROOT/'.work/OceanLevels.html').as_uri(),wait_until='domcontentloaded')
    p.wait_for_function('document.getElementById("notice").hidden===true',timeout=45000)
    r=Embedded(p)
    for n in [1,11,41,91,100]:
        p.evaluate('n=>play(n)',n)
        r.idle('g.board?.level.id==='+str(n))
        if n==11:
            body=r.js('g.board.field.bodies.find(b=>g.board.level.recipes.some(x=>x.parts.includes(b.key)))')
            r.tap(body['x'],body['y'])
        stock=r.state()['hints']
        r.btn('Hint')
        r.idle('g.board.hintBand.active && g.board.instruction.node.activeInHierarchy')
        a=r.state()['attempt']
        h=a['hint']
        def visible():
            actual=r.js('[...g.board.items].filter(([key,v])=>v.guide.active && v.guide.node.activeInHierarchy).map(([key])=>key)')
            assert set(actual)=={h['item']}|({h['other']} if h.get('other') else set()),(actual,h)
            targets=r.js('g.board.targets.map((v,i)=>v.guide.active && v.guide.node.activeInHierarchy?i:-1).filter(i=>i>=0)')
            assert targets==([] if h.get('other') else [h['to']]),(targets,h)
            assert r.state()['hints']==stock-1
        visible()
        r.btn('Hint')
        visible()
        if n==11:assert h.get('other'),h
        print(n,h,r.js('g.board.instruction.string'),flush=True)
        r.shot('hint-'+str(n))
        if n==1:
            p.set_viewport_size(dict(width=320,height=568))
            p.wait_for_timeout(700)
            visible()
            r.shot('hint-small')
            p.set_viewport_size(dict(width=390,height=844))
            p.wait_for_timeout(700)
        def tap_item(key):
            b=r.js('g.board.field.bodies.find(b=>b.key==="'+key+'")')
            r.tap(b['x'],b['y'])
        tap_item(h['item'])
        if h.get('other'):tap_item(h['other'])
        else:
            goal=r.js('g.board.field.box.goals')[h['to']]
            r.tap(goal['x'],goal['y'])
        r.idle('!g.board.a.hint && !g.board.hintBand.active')
        assert r.state()['attempt']['errors']==0
    print('Hints UI OK')

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader','--disable-background-networking'])
        try:check(browser.new_page(viewport=dict(width=390,height=844),has_touch=True,locale='ru-RU'))
        finally:browser.close()
