"""Use a disposable all-unlocked profile to compare the map and board paintings."""
from web_route import Route, open_game, sync_playwright


def check(pw, w, h):
    browser, page = open_game(pw, w, h, html=True)
    try:
        r = Route(page)
        r.shot('home')
        r.btn('Map')
        for i in range(1, 11):
            if i > 1:
                r.btn('NextPage')
            art = f'sea{i:02d}'
            assert r.js('g.nav.route.children[0].name') == art
            r.shot('map-%02d' % i)
        r.btn('Back')
        r.js("""g.saves.commit({state:{...g.saves.state,rev:1,open:100,
                best:Array(99).fill(3).concat(0),rewards:Array.from({length:33},(_,i)=>3*(i+1)),
                trained:true,sound:false},effect:{kind:'save'}})""")
        r.btn('Map')
        for i in range(10, 0, -1):
            art = f'sea{i:02d}'
            assert r.js('g.nav.route.children[0].name') == art
            for level in (i*10, i*10-5):
                if r.js('g.nav.scrollable'):
                    r.js(f'g.nav.scrollBy({1000 if level%10==0 else -1000})')
                r.btn('Level-'+str(level))
                if r.js('g.dialogs.includes("confirm")'):
                    r.btn('Confirm')
                assert r.js('g.board.level.id') == level
                assert r.js('g.board.level.place.art') == art
                assert r.js('g.surface.children.some(n=>n.name==="'+art+'")')
                assert r.js('!!g.surface.getChildByName("Current").getChildByName("Visitor")') == (level%10==0)
                r.shot('play-%03d' % level)
                r.btn('Pause')
                if level==100:
                    r.shot('pause')
                r.btn('Map')
                assert r.js('g.nav.route.children[0].name') == art
            if i>1:
                r.btn('PreviousPage')
        r.btn('Continue')
        assert r.js('g.board.level.id')==5
        assert not r.errors, r.errors
        print('SCENERY OK', w, h)
    finally:
        browser.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        check(pw, 390, 844)
