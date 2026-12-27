"""Verify that the optional level picker is offline, playable and isolated from real saves."""
from web_smoke import ROOT, sync_playwright, screenshot
from web_route import Route


class Embedded(Route):
    """Translate the existing gesture checks to the bounds of the game frame."""
    def __init__(self, page):
        self.p = page

    def js(self, code):
        return self.p.evaluate("() => {const g=game;return ("+code+");}")

    def idle(self, condition='true'):
        self.p.wait_for_function("() => {const g=game;return !g.board?.busy && !g.pressed && "
                                 "g.sceneAge>=g.enabledAt && ("+condition+");}",timeout=15000)

    def coords(self, x, y):
        return self.p.evaluate("""([x,y])=>{
            const box=game.box,r=frame.getBoundingClientRect();
            return [r.x+(.5+(x-box.cx)/box.width)*r.width,r.y+(.5+(y-box.cy)/box.height)*r.height]
        }""",[x,y])


def check(page):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:270]) if m.type == 'error' else None)
    page.context.set_offline(True)
    page.goto((ROOT/'.work/OceanLevels.html').as_uri(), wait_until='domcontentloaded')
    try:
        page.wait_for_function('document.getElementById("notice").hidden===true',timeout=35000)
        assert page.evaluate('game.saves.state.attempt.level') == 11
        assert page.evaluate('localStorage.length') == 0
        page.wait_for_timeout(500)
        screenshot(page,'preview-home')
        # A real gesture inside the embedded game, followed by a fresh deal.
        route = Embedded(page)
        route.btn('Hint')
        page.wait_for_function('game.saves.state.attempt.hint!==null')
        page.click('#retry')
        assert page.evaluate('game.saves.state.attempt.hint===null')
        while route.state()['attempt']:
            route.next('drag')
        route.idle("g.page==='result'")
        route.btn('Next')
        page.wait_for_function('current===12 && game.saves.state.attempt.level===12')
        assert page.url.endswith('#12')
        for n in range(1,101):
            page.locator('#grid button').nth(n-1).click()
            page.wait_for_function('n=>game.saves.state.attempt?.level===n && game.board?.level.id===n',arg=n)
            assert page.evaluate('current===game.board.level.id && game.saves.warning===""')
        page.wait_for_timeout(550)
        screenshot(page,'preview-end')
        page.click('#details summary')
        assert page.locator('#recipes li').count()==7
        page.click('#details summary')
        page.click('#progression summary')
        assert page.locator('#legs tr').count()==9
        assert page.locator('#legs tr').first.locator('td').all_inner_texts()==['11,2','2,3','6,83']
        assert page.locator('#legs tr').last.locator('td').all_inner_texts()==['15,8','6,1','3,77']
        page.locator('#progression').scroll_into_view_if_needed()
        screenshot(page,'preview-balance')
        page.locator('#legs button').nth(3).click()
        assert page.evaluate('game.board.level.id===41')
        page.click('#progression summary')
        page.click('#grid button:nth-child(100)')
        page.set_viewport_size({'width':390,'height':844})
        page.wait_for_timeout(750)
        screenshot(page,'preview-mobile')
        page.click('#choose')
        page.wait_for_timeout(300)
        assert page.evaluate("game.dialogs.at(-1)==='pause'")
        screenshot(page,'preview-picker')
        page.click('#close')
        assert page.evaluate("!game.dialogs.length && game.page==='play'")
        page.click('#choose')
        page.click('#grid button:nth-child(41)')
        assert not page.locator('#panel').is_visible()
        assert page.evaluate("game.saves.state.attempt.level===41 && !game.dialogs.length")
        page.set_viewport_size({'width':320,'height':520})
        page.wait_for_timeout(400)
        page.click('#choose')
        assert page.evaluate("document.body.scrollWidth===innerWidth")
        page.click('#grid button:nth-child(100)')
        assert page.evaluate("game.saves.state.attempt.level===100 && !game.dialogs.length")
        route.idle('g.board.field.bodies.length===9')
        while route.state()['attempt']:
            route.next('tap')
        route.idle("g.page==='result'")
        route.btn('Next')
        assert page.evaluate("game.page==='summary'")
        screenshot(page,'preview-tiny-summary')
        assert page.url.endswith('#100')
        page.reload(wait_until='domcontentloaded')
        page.wait_for_function('document.getElementById("notice").hidden===true',timeout=35000)
        assert page.evaluate('game.saves.state.attempt.level===100 && !game.saves.state.attempt.caught.length')
        page.evaluate("location.hash='41'")
        page.wait_for_function('game.saves.state.attempt.level===41')
        page.evaluate("location.hash='101'")
        page.wait_for_function('game.saves.state.attempt.level===11')
        assert page.evaluate('localStorage.length')==0
        assert not errors,errors
        print('Preview OK. 100 boards, hint, replay, mobile panel, bookmarks, no persistent writes.')
    except Exception:
        print('Preview errors',errors,flush=True)
        screenshot(page,'preview-error')
        raise


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader','--disable-background-networking'])
        page=browser.new_page(viewport={'width':1366,'height':920},has_touch=True,locale='ru-RU')
        try:
            check(page)
        finally:
            browser.close()
