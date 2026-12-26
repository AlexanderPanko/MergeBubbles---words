"""Play through the timer boundary using a temporary browser profile."""
from web_route import Route, open_game, sync_playwright


def check(page):
    r = Route(page)
    r.btn('Start')
    r.idle('g.board.guideAge>.6')
    assert r.js('g.board.elapsedMs') == 0
    assert r.js('g.board.clock.remaining.string') == '0:45'
    r.next('tap')
    r.idle('g.board.elapsedMs>1050')
    r.shot('timer')
    r.btn('Pause')
    paused = r.state()['attempt']['elapsedMs']
    page.wait_for_timeout(450)
    assert r.js('g.board.elapsedMs') == paused
    page.reload(wait_until='domcontentloaded')
    r.wait_ready()
    assert r.state()['attempt']['elapsedMs'] == paused
    r.btn('Start')
    assert r.js('g.board.elapsedMs') >= paused
    # Check the precise boundary and one full pulse without waiting for a frame.
    assert r.js("""(() => {
        const c=g.board.clock;
        const check=(left,risk=true)=>c.update(g.board.level.targetSeconds*1000-left,risk);
        check(43001);
        if(c.remaining.string!=='0:44')return false;
        check(43000);
        if(c.remaining.string!=='0:43')return false;
        check(1);
        if(c.remaining.string!=='0:01')return false;
        check(5001);
        if(c.glow.active)return false;
        check(5000);
        if(!c.glow.active || c.root.scale.x!==1)return false;
        check(4500);
        if(c.root.scale.x<1.05)return false;
        check(4000);
        if(c.root.scale.x!==1)return false;
        check(3000,false);
        if(c.glow.active)return false;
        check(0);
        if(!c.glow.active)return false;
        if(c.remaining.string!=='0:00')return false;
        check(-1);
        if(c.remaining.string!=='0:00')return false;
        return !c.glow.active && c.root.scale.x===1;
    })()""")
    r.js('g.board.tick(g.board.level.targetSeconds-5-g.board.elapsedMs/1000+.1)')
    r.idle('g.board.clock.root.scale.x>1.04')
    r.shot('timer-warning')
    r.btn('Pause')
    scale = r.js('g.board.clock.root.scale.x')
    assert r.js('g.board.clock.glow.active')
    page.wait_for_timeout(350)
    assert r.js('g.board.clock.root.scale.x') == scale
    r.btn('Resume')
    r.idle('!g.board.clock.glow.active')
    assert r.js('g.board.clock.root.scale.x===1')
    r.shot('overtime')
    for _ in range(8):
        r.next('drag')
    r.idle('g.page==="result" && g.nav.age>1')
    r.shot('timer-result')
    result = r.state()['result']
    assert result['stars'] == 2 and result['errors'] == 0
    assert result['elapsedMs'] > 45000
    r.btn('Next')
    assert r.js('g.board.elapsedMs<2000 && g.board.level.targetSeconds===30')
    assert not r.errors, r.errors
    print('Stopwatch OK', result)


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser, page = open_game(pw, 390, 650, html=True)
        try:
            check(page)
        finally:
            browser.close()
