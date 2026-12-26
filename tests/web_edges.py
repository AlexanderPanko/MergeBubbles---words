"""Exercise interrupted input, storage failures, and aspect changes on the local HTML."""
from web_route import Route, GAME
from web_smoke import open_game, sync_playwright, screenshot

def exercise(p):
    r=Route(p)
    r.btn('Start')
    s=r.state()
    # Quota exhaustion before a hint, resize while blocked, retry exactly once.
    p.evaluate("""() => {
        const original=Storage.prototype.setItem;
        Storage.prototype.setItem=function(key,value) {
            if (window.testQuota && key.startsWith('finds.save.'))throw new DOMException('Full','QuotaExceededError');
            return original.apply(this,arguments);
        };
        window.testQuota=true;
    }""")
    r.btn('Hint')
    assert r.js("g.dialogs.at(-1)==='saveError'") and r.state()==s
    r.shot('storage-failure')
    p.set_viewport_size({'width':320,'height':512})
    r.idle('g.box.h<627')
    p.evaluate('window.testQuota=false')
    r.btn('RetrySave')
    assert r.state()['hints']==4 and r.js("g.board.a.hint.item") and not r.js('g.dialogs.length')
    assert r.js("g.board.state.hints")==4
    r.shot('retry-after-resize')
    r.btn('Hint')
    assert r.state()['hints']==4
    r.next('tap')
    s=r.state()
    p.evaluate('window.testQuota=true')
    r.btn('Hint')
    r.btn('Cancel')
    p.evaluate('window.testQuota=false')
    assert r.state()==s and r.js('g.pending===null')
    # A second contact and cancellation cannot create a pair or consume a hint.
    cdp=p.context.new_cdp_session(p)
    def dispatch(phase, points):
        cdp.send('Input.dispatchTouchEvent',{'type':'touch'+phase,
            'touchPoints':[{'id':k,'x':x,'y':y} for k,(x,y) in enumerate(points)]})
    body,target=r.js("""(()=>{const b=g.board.field.bodies[0],t=g.board.field.box.goals[0];
        return [[b.x,b.y],[t.x,t.y]]})()""")
    b,t=r.coords(*body),r.coords(*target)
    dispatch('Start',[b])
    dispatch('Start',[b,t])
    dispatch('Move',[t,b])
    dispatch('Cancel',[])
    r.idle('!g.board.input.active')
    assert r.state()==s
    # Out-of-bounds drag must NOT affect the score.
    p.mouse.move(*b)
    p.mouse.down()
    p.mouse.move(2,2,steps=6)
    p.mouse.up()
    r.idle()
    assert r.state()==s
    # A pause drops the gesture and checkpoints only stationary, uncaught items.
    p.mouse.move(*b);p.mouse.down()
    p.mouse.move(*t,steps=2)
    p.keyboard.press('Escape')
    p.mouse.up()
    r.idle("g.dialogs.at(-1)==='pause'")
    saved=r.state()
    assert saved['attempt']['caught']==s['attempt']['caught']
    assert saved['attempt']['errors']==s['attempt']['errors']
    assert len(saved['attempt']['positions'])==8
    r.btn('Resume')
    assert r.js('!g.board.input.selected && !g.board.input.active')
    for w,h in [(915,412),(384,940),(360,640)]:
        p.set_viewport_size({'width':w,'height':h})
        r.idle(f'Math.abs((g.box.width/g.box.height)-{w}/{h})<.01')
        assert r.js("""g.board.field.bodies.every(b=> b.x>=b.r && b.x+b.r<=390 &&
            b.y-b.r>=g.board.field.box.top-.1 && b.y+b.r<=g.board.field.box.bottom+.1)""")
        r.shot('resize-'+str(w))
    # Corrupt the latest slot and confirm automatic fallback to the previous snapshot.
    r.next('tap')
    old=r.state()
    # A pause adds one checkpoint. It also keeps the subsequent page unload
    # from writing a new checkpoint while the simulated damage is in place.
    r.btn('Pause')
    assert r.state()['rev']==old['rev']+1
    p.evaluate("""() => {
        const keys=['finds.save.0','finds.save.1'];
        const rev=k=>JSON.parse(JSON.parse(localStorage.getItem(k)).data).rev;
        localStorage.setItem(keys.sort((a,b)=>rev(b)-rev(a))[0],'{bad');
    }""")
    p.reload(wait_until='domcontentloaded')
    r.wait_ready()
    assert r.state()==old and r.js('!!g.saves.warning'),(old,r.state())
    r.shot('recovery')
    r.btn('Start')
    r.next('tap')
    # An error during a matched move must also leave the item on the field.
    s=r.state()
    body,target=r.js("""(()=>{const b=g.board.field.bodies[0]; const i=g.board.level.groups.findIndex(c=>c.members.includes(b.key));
        const t=g.board.field.box.goals[i];return [[b.x,b.y],[t.x,t.y]]})()""")
    p.evaluate('window.testQuota=true')
    # Reinstall the fault after reload. The patch above was scoped to the first page.
    p.evaluate("""() => {const save=Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){
        if(window.testQuota && k.startsWith('finds.save.'))throw Error('full');
        return save.call(this,k,v);
    }}""")
    r.tap(*body);r.tap(*target)
    r.idle("g.dialogs.at(-1)==='saveError'")
    assert r.state()==s
    p.evaluate('window.testQuota=false')
    r.btn('RetrySave')
    r.idle()
    assert len(r.state()['attempt']['caught'])==len(s['attempt']['caught'])+1
    assert r.state()['rev']==s['rev']+1
    assert not r.errors,r.errors
    print('EDGE CASES OK. Storage retry, gesture cancel, resize, rollback and continue',flush=True)

if __name__=='__main__':
    with sync_playwright() as pw:
        browser,p=open_game(pw,390,844,html=True)
        try:
            exercise(p)
        except Exception:
            screenshot(p,'error')
            print(p.evaluate("() => {const g="+GAME+";return [g.page,g.dialogs,g.saves.state.rev,g.box]}"))
            raise
        finally:
            browser.close()
