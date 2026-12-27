"""Verify map gestures, hit areas and aspect ratio in the standalone build."""
from web_route import Route, open_game, sync_playwright


def check(pw, width, height):
    browser, page = open_game(pw, width, height, html=True)
    try:
        r = Route(page)
        assert r.js("!!g.layer.getChildByName('Start') && !g.layer.getChildByName('Pulse')")
        r.shot(f'home-{width}')
        r.btn('Map')
        pulse="g.nav.route.getChildByName('Level-1').getChildByName('Pulse')"
        assert r.js("!!"+pulse+".getChildByName('glint')")
        assert r.js("!g.nav.route.getChildByName('Level-2').getChildByName('Pulse')")
        r.idle(pulse+".scale.x>1.035")
        r.shot(f'map-top-{width}')
        def painting(index):
            name = f'sea{index:02d}'
            assert r.js('g.nav.route.children[0].name') == name
            assert r.js("""(()=>{
                const n=g.nav.route.children[0], box=n.getComponent('cc.UITransform');
                const rect=g.ui.art[n.name].rect;
                return Math.abs(box.width/box.height-rect.width/rect.height)<.001 &&
                    box.height>=g.nav.mapHeight-.01;
            })()""")
        painting(1)
        back, title, badge = r.js('["Back","Text","Pill"].map(name=>g.layer.getChildByName(name).position.x)')
        assert abs((back-25) - (390-badge-58)) < 1
        assert abs(title - (back+25+badge-58)/2) < 2
        def ids():
            return r.js('g.ui.buttons.filter(b=>b.node.name.startsWith("Level-")).map(b=>Number(b.node.name.slice(6)))')
        assert ids()==list(range(1,11))
        r.btn('PreviousPage')
        assert ids()==list(range(1,11))
        for i in range(1,10):
            r.btn('NextPage')
            painting(i+1)
            assert ids()==list(range(10*i+1,10*i+11))
        r.btn('NextPage')
        assert ids()==list(range(91,101))
        r.shot(f'map-last-{width}')
        r.btn('Level-91')
        assert r.js('g.page==="map" && g.saves.state.open===1')
        r.btn('Current')
        assert ids()==list(range(1,11))
        x,y=r.coords(300,280)
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(*r.coords(55,289),steps=6)
        page.mouse.up()
        r.idle('g.nav.first===10')
        r.btn('PreviousPage')
        assert ids()==list(range(1,11))
        if height >= 844:
            assert not r.js('g.nav.scrollable')
            r.btn('Back')
            assert r.js('g.page==="home"')
            assert not r.errors, r.errors
            return
        r.btn('Scroll')
        r.idle('g.nav.offset>0 && !!g.nav.motion')
        r.idle('!g.nav.motion && g.nav.offset===g.nav.mapHeight-g.box.h')
        r.btn('Scroll')
        r.idle('g.nav.offset===0')
        assert r.js('g.nav.scrollable')
        level = r.js('g.ui.buttons.filter(b=>b.node.name==="Level-5").map(b=>[b.x,b.y])[0]')
        x, y = r.coords(*level)
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x, y-65, steps=3)
        page.mouse.up()
        r.idle('g.nav.offset>100')
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x, 5, steps=8)
        page.mouse.up()
        r.idle()
        assert r.js('g.page==="map" && g.nav.offset===g.nav.mapHeight-g.box.h')
        assert r.js('g.ui.buttons.find(b=>b.node.name==="Level-10").y < g.box.h-73')
        r.shot(f'map-bottom-{width}')
        page.mouse.wheel(0, -900)
        r.idle('g.nav.offset<g.nav.mapHeight-g.box.h')
        page.mouse.move(x, 80)
        page.mouse.down()
        page.mouse.move(x, height-10, steps=6)
        page.mouse.up()
        r.idle('g.nav.offset===0')
        r.btn('Level-1')
        assert r.js('g.page==="play"')
        r.btn('Pause')
        r.btn('Map')
        r.shot(f'map-continue-{width}')
        assert r.js('g.nav.fading.every(({node,y,radius})=>!node.active || '
                    'Math.min(y-g.nav.offset,g.box.h-y+g.nav.offset)-radius>73)')
        r.btn('Scroll')
        assert r.js('g.ui.buttons.find(b=>b.node.name==="Continue").y === '
                    'g.ui.buttons.find(b=>b.node.name==="Scroll").y')
        r.btn('Continue')
        assert r.js('g.page==="play"')
        assert not r.errors, r.errors
    finally:
        browser.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        check(pw, 320, 480)
        check(pw, 1273, 593)
        check(pw, 390, 844)
