"""Verify map gestures, hit areas and aspect ratio in the standalone build."""
from web_route import Route, open_game, sync_playwright


def check(pw, width, height):
    browser, page = open_game(pw, width, height, html=True)
    try:
        r = Route(page)
        r.shot(f'home-{width}')
        r.btn('Map')
        r.shot(f'map-top-{width}')
        assert r.js('Math.abs(g.nav.route.children[0].getComponent("cc.UITransform").width / '
                    'g.nav.route.children[0].getComponent("cc.UITransform").height - 863/1822)<0.001')
        back, title, badge = r.js('["Back","Text","Pill"].map(name=>g.layer.getChildByName(name).position.x)')
        assert abs((back-25) - (390-badge-50)) < 1
        assert abs(title - (back+25+badge-55)/2) < 1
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
