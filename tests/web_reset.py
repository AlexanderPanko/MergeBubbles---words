"""Exercise the reset shortcut in the packaged game without touching real saves."""
from web_route import Route, open_game, sync_playwright


def check(page):
    r = Route(page)
    r.btn('Settings')
    r.btn('sound')
    r.btn('Close')
    r.btn('Start')
    r.btn('Hint')
    r.next('tap')
    r.btn('Pause')
    before = r.state()
    assert before['hints'] == 4 and before['attempt']['caught']
    page.keyboard.press('Shift+r')
    assert r.state() == before
    page.keyboard.press('r')
    r.idle('g.page==="home" && !g.dialogs.length && !g.board')
    reset = r.state()
    assert reset['rev'] == before['rev'] + 1
    assert not reset['sound'] and reset['hints'] == 5
    assert reset['open'] == 1 and not reset['attempt'] and not reset['result']
    page.reload(wait_until='domcontentloaded')
    r.wait_ready()
    assert r.state() == reset
    r.btn('Start')
    assert r.state()['attempt']['level'] == 1 and r.js('!!g.board.demo')
    page.keyboard.press('r')
    r.idle('g.page==="home" && !g.board')
    assert not r.errors, r.errors
    print('Reset from pause and play, reload and first tutorial OK')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser, page = open_game(pw, 390, 844, html=True)
        try:
            check(page)
        finally:
            browser.close()
