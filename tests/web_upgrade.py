"""Play an actual 0.2.4 HTML to its finale, then upgrade a disposable copy at the same path."""
import argparse
from pathlib import Path
import shutil
import tempfile
from web_route import Route, open_game, sync_playwright
from web_smoke import ROOT


def upgrade(page, old, target):
    shutil.copyfile(old, target)
    page.goto(target.as_uri(), wait_until='domcontentloaded')
    r = Route(page)
    assert r.state()['content'] == 2 and len(r.state()['best']) == 10
    r.btn('Settings')
    r.btn('vibration')
    r.btn('Close')
    r.btn('Start')
    r.btn('Hint')
    for level in range(1, 11):
        while r.state()['attempt']:
            # Some old boards move bubbles to different rows after a merge.
            r.idle('!g.board.celebrations.length && !g.board.rising && '
                   'g.board.field.bodies.every(b => Math.hypot(b.vx,b.vy)<32)')
            r.next('tap')
        r.idle("g.page==='result'")
        print('Previous version completed', level, flush=True)
        if level != 10:
            r.btn('Next')
    before = r.state()
    assert before['open'] == 10 and all(before['best'])
    r.shot('previous-result')
    shutil.copyfile(ROOT/'dist/OceanFinds.html', target)
    page.reload(wait_until='domcontentloaded')
    r.wait_ready()
    loaded = r.state()
    assert not r.js('g.saves.warning')
    assert loaded == {**before, 'best':before['best']+[0]*90, 'open':11, 'content':3, 'rev':before['rev']+1}
    r.shot('upgraded-result')
    r.btn('Next')
    assert r.state()['attempt']['level'] == 11
    r.btn('Pause')
    r.btn('Map')
    assert r.js('g.nav.first') == 10
    r.shot('upgraded-map')
    r.btn('Continue')
    while r.state()['attempt']:
        r.next('tap')
    r.idle("g.page==='result'")
    assert r.state()['open'] == 12 and r.state()['hints'] == before['hints']
    assert not r.errors, r.errors
    print('UPGRADE OK. Continued at 11 from the original 10th result with saved settings and rewards.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('previous', type=Path)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(dir=ROOT/'.work') as folder, sync_playwright() as pw:
        browser, page = open_game(pw, 390, 844, html=True)
        try:
            upgrade(page, args.previous, Path(folder)/'OceanFinds.html')
        finally:
            browser.close()
