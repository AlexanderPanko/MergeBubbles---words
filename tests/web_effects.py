from web_route import Route, open_game, screenshot, sync_playwright


def check(pw, w, h):
    browser, page = open_game(pw, w, h, html=True)
    try:
        r = Route(page)
        r.btn('Start')
        r.idle('g.board.guideAge>.9')
        r.shot(f'tutor-{w}')
        bucket = r.js('g.board.field.bodies.find(b=>b.key==="bucket")')
        goal = r.js('g.board.field.box.goals[0]')
        r.tap(bucket['x'], bucket['y'])
        assert r.js('!g.board.demo && g.board.input.selected==="bucket"')
        r.tap(goal['x'], goal['y'])
        r.idle('g.board.bursts.length>0')
        screenshot(page, f'burst-{w}')
        assert r.state()['attempt']['caught']==['bucket']
        r.btn('Pause')
        r.shot(f'paused-{w}')
        r.btn('Settings')
        r.btn('Close')
        r.btn('Resume')
        for i in range(8):
            r.next('drag' if i%2 else 'tap')
        r.idle('g.page==="result" && g.nav.age>.8')
        r.shot(f'victory-{w}')
        assert r.state()['result']['stars'] == 3
        r.btn('Next')
        assert r.state()['attempt']['level'] == 2
        assert not r.errors, r.errors
        print('Effects OK', w, flush=True)
    finally:
        browser.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        check(pw, 320, 480)
        check(pw, 390, 844)
