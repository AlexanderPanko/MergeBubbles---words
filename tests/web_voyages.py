"""Resume between two waves and replay the last reward level in an isolated offline browser."""
import json
import subprocess
from web_route import Route, open_game, sync_playwright
from web_smoke import ROOT


def before_final(threshold=0):
    # Build a real pair of save slots, with one late finish on 99. Run npm test first.
    script = """
    const { SaveGame } = require('./.work/test/core/Storage');
    const { ocean } = require('./.work/test/core/Ocean');
    const { boardKeys, proposedHint } = require('./.work/test/core/Rules');
    const slots = {};
    const save = new SaveGame({getItem: k => slots[k] ?? null, setItem: (k, v) => slots[k] = v});
    for (const l of ocean.slice(0, -1)) {
        save.apply({type: 'start', level: l.id});
        while (save.state.attempt) {
            const a = save.state.attempt;
            const pair = proposedHint(l, a, boardKeys(l, a));
            const elapsedMs = l.id === 99 ? 60000 : 1000;
            if (!save.apply({type: 'match', pair, elapsedMs, positions: {}})) throw Error(l.id);
        }
    }
    save.apply({type: 'dismiss'});
    const threshold = Number(process.argv[1]);
    if (threshold) save.apply({ type:'start', level:100, threshold });
    console.log(JSON.stringify(slots));
    """
    return json.loads(subprocess.check_output(['node', '-e', script, str(threshold)], cwd=ROOT))


def check_shells(r, key_dealt):
    # The pearl starts on the field. The key is the first bubble in reserve.
    # After one wave, each dealt double shell still has exactly one lock.
    r.idle('!g.board.celebrations.length && !g.board.rising')
    shells = r.js("""g.board.level.doubleShells.map(key=>{
        const view=g.board.items.get(key);
        if(!view)return [key,'reserve'];
        return [key,view.root.active && !view.picture.active && view.shell?.active &&
            view.lock?.active && !view.secondLock?.active ? 'locked' : 'unexpected'];
    })""")
    assert dict(shells) == {'pearlLoose':'locked', 'key':'locked' if key_dealt else 'reserve'}, shells
    on_field = r.js("g.board.field.bodies.map(b=>b.key)")
    assert 'pearlLoose' in on_field and ('key' in on_field) == key_dealt


def check(page, requested=0):
    r = Route(page)
    page.evaluate('slots => Object.entries(slots).forEach(([k,v]) => localStorage.setItem(k,v))', before_final(requested))
    page.reload(wait_until='domcontentloaded')
    r.wait_ready()
    assert r.state()['best'] == [3]*98+[2, 0]
    if requested:
        r.btn('Start')
    else:
        r.btn('Map')
        assert r.js('g.nav.first') == 90
        r.btn('Level-100')
    a = r.state()['attempt']
    threshold = a['threshold']
    assert a['level'] == 100 and (not requested or threshold == requested)
    # An early refill can add another merge before the third placement.
    while len(r.state()['attempt']['caught']) < 3:
        r.next('tap')
    check_shells(r, threshold >= 4)
    r.btn('Hint')
    r.btn('Pause')
    state = r.state()
    assert {'compass','chart'} <= set(state['attempt']['made'])
    assert set(state['attempt']['caught']) == {'scope','compass','chart'}
    assert state['attempt']['hint'] and state['hints'] == 37
    page.reload(wait_until='domcontentloaded')
    r.wait_ready()
    assert r.state() == state
    r.btn('Start')
    r.shot(f'final-resume-{threshold}')
    check_shells(r, threshold >= 4)
    r.btn('Hint')
    assert r.state()['hints'] == 37
    if threshold == 3:
        r.next('drag')
        check_shells(r, True)
    while r.state()['attempt']:
        r.next('drag')
    r.idle('g.page==="result"')
    assert r.state()['result']['stars'] == 3
    r.btn('Next')
    assert r.js('g.page') == 'summary'
    assert sum(r.state()['best']) == 299
    r.shot('summary-299')
    r.btn('Map')
    r.btn('Level-99')
    while r.state()['attempt']:
        r.next('tap')
    r.idle('g.page==="result"')
    after = r.state()
    assert after['result']['stars'] == 3 and not after['result']['first']
    assert after['best'] == [3]*100 and after['open'] == 100
    assert after['rewards'] == state['rewards'] and after['hints'] == state['hints']
    r.btn('Map')
    r.btn('Summary')
    assert r.js('g.page') == 'summary'
    r.shot('summary-replay')
    assert not r.errors, r.errors
    print('FINAL OK. Threshold',threshold,'resumed between waves, replay improved 299 to 300 without duplicate bonus.',flush=True)
    return threshold


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser, page = open_game(pw, 390, 844, html=True)
        try:
            rolled = check(page)
            for threshold in (3,4,5):
                if threshold != rolled:
                    check(page, threshold)
        finally:
            browser.close()
