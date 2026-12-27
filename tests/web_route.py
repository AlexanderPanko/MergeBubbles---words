"""Tap the real Cocos UI. State is only read to locate moving sprites and assert outcomes."""
import argparse, json, time
from web_smoke import open_game, screenshot, sync_playwright, OUT

GAME = "cc.director.getScene().getChildByName('Canvas').getComponent('BubbleMatch')"
class Route:
    def __init__(self, p):
        self.p=p
        self.errors=[]
        p.on('pageerror',lambda e:self.errors.append(str(e)))
        p.on('console',lambda msg: self.errors.append(msg.text) if msg.type=='error' else None)
        self.wait_ready()
    def wait_ready(self):
        self.p.wait_for_function("() => typeof cc !== 'undefined' && cc.director?.getScene()?.getChildByName('Canvas')?.getComponent('BubbleMatch')?.ui", timeout=35000)
        self.idle()
    def js(self,code):
        return self.p.evaluate("() => {const g="+GAME+";return ("+code+");}")
    def idle(self,condition='true'):
        self.p.wait_for_function("() => {const g="+GAME+";return (!g.board?.busy && !g.pressed && g.sceneAge>=g.enabledAt && ("+condition+"));}",timeout=15000)
    def state(self):
        return self.js('g.saves.state')
    def coords(self,x,y):
        v=self.js('g.box')
        return (round((.5+(x-v['cx'])/v['width'])*self.p.viewport_size['width'],1),
                round((.5+(y-v['cy'])/v['height'])*self.p.viewport_size['height'],1))
    def tap(self,x,y):
        self.p.touchscreen.tap(*self.coords(x,y))
    def btn(self,name):
        self.idle()
        buttons=self.js('g.ui.buttons.map(({node,x,y})=>[node.name,x,y])')
        match=next((v for v in buttons if v[0]==name),None)
        assert match,(name,buttons,self.js('g.page'))
        self.tap(*match[1:])
        self.idle()
    def shot(self,name):
        self.p.wait_for_timeout(175)
        screenshot(self.p,name)
    def next(self,mode,wrong=False):
        # A refill only disables the incoming bubbles. Wait before choosing from all of them.
        self.idle('!g.board.rising')
        current=self.state()
        a=current['attempt']
        opts=self.js("""g.board.field.bodies.filter(b=>g.board.items.get(b.key).picture.active).map(
            ({key,x,y})=>({key,x,y,to:g.board.level.groups.findIndex(c=>c.members.includes(key))}))""")
        recipes=self.js('g.board.level.recipes')
        present={b['key']:b for b in opts}
        pair=next((r['parts'] for r in recipes if all(i in present for i in r['parts'])),None)
        if not pair and not any(b['to']>=0 for b in opts):
            # Only ingredients waiting for the first wave to open their partners remain.
            self.idle('!g.board.celebrations.length && !g.board.rising')
            opts=self.js("""g.board.field.bodies.filter(b=>g.board.items.get(b.key).picture.active).map(
                ({key,x,y})=>({key,x,y,to:g.board.level.groups.findIndex(c=>c.members.includes(key))}))""")
            present={b['key']:b for b in opts}
            pair=next((r['parts'] for r in recipes if all(i in present for i in r['parts'])),None)
        if pair and not wrong:
            body,target=[present[i] for i in pair]
        elif a['hint']:
            body=next(x for x in opts if x['key']==a['hint']['item'])
        else:
            body=sorted([v for v in opts if v['to']>=0],key=lambda x:x['to'])[0]
        to=body['to'] if not wrong else (body['to']+1)%3
        if not pair or wrong:target=self.js('g.board.field.box.goals')[to]
        x,y=self.coords(body['x'],body['y'])
        tx,ty=self.coords(target['x'],target['y'])
        if mode=='drag':
            self.p.mouse.move(x,y)
            self.p.mouse.down()
            self.p.mouse.move(tx,ty,steps=4)
            self.p.mouse.up()
        else:
            self.p.touchscreen.tap(x,y)
            assert self.js('g.board.input.selected')==body['key'],(a,body)
            self.p.touchscreen.tap(tx,ty)
        self.idle('g.saves.state.rev>'+str(current['rev']))
        saved=self.state()
        assert saved['rev']==current['rev']+1
        if saved['attempt']:
            out=saved['attempt']
            assert out['errors']==a['errors']+int(wrong)
            if pair and not wrong:assert len(out['made'])==len(a['made'])+1
            elif not wrong:assert out['caught']==a['caught']+[body['key']]
        return saved

def route(p,mode):
    r=Route(p)
    r.shot('home')
    r.btn('Settings');r.shot('settings')
    r.btn('sound');r.btn('vibration');r.shot('settings-off')
    r.btn('Close')
    r.btn('Map');r.shot('map')
    r.btn('Level-3');assert r.js('g.page')=='map'
    r.btn('Back');r.btn('Start')
    r.shot('tutorial')
    r.next('drag',True)
    r.shot('wrong')
    r.btn('Hint');r.btn('Hint')
    assert r.state()['hints']==4
    r.shot('hint')
    p.reload(wait_until='domcontentloaded')
    r.wait_ready()
    assert r.state()['hints']==4
    assert not r.state()['sound'] and not r.state()['vibration']
    r.btn('Start')
    r.shot('continue')
    r.btn('Pause');r.shot('pause')
    r.btn('Settings');r.btn('Close');r.btn('Replay');r.shot('restart')
    r.btn('Cancel');r.btn('Resume')
    assert r.state()['attempt']['hint']
    r.btn('Pause');r.btn('Replay');r.btn('Confirm')
    assert not r.state()['attempt']['hint']
    n=0
    count=len(r.state()['best'])
    assert count==100
    opened=0
    for level in range(1,count+1):
        assert r.state()['attempt']['level']==level
        if level>10 and level%10==1:
            r.btn('Pause');r.btn('Map')
            assert r.js('g.nav.first')==level-1
            r.shot('leg-%02d'%(level//10+1))
            r.btn('Continue')
        if level==2:
            r.shot('beach')
            r.next('tap');n+=1
            r.btn('Pause');r.btn('Map');r.shot('map-two')
            r.btn('Level-1');r.shot('replace')
            r.btn('Cancel');r.btn('Continue')
            assert len(r.state()['attempt']['caught'])==1
        r.shot('level-%02d'%level)
        if level>=5:
            shell=r.js("g.board.field.bodies.find(b=>g.board.level.shells.includes(b.key))")
            before=r.state()
            r.tap(shell['x'],shell['y'])
            assert before==r.state()
        while r.state()['attempt']:
            action=mode if mode!='both' else ('drag' if n%2==0 else 'tap')
            save=r.next(action)
            n+=1
            if level==1 and save['attempt'] and len(save['attempt']['caught'])==3:
                # Check immediately, before a slow screenshot can outlast the first wave.
                assert r.js('g.board.celebrations.length===1 && !g.board.busy')
            if save['attempt'] and len(save['attempt']['caught'])==3 and level in (5,7,9,10,41,61,100):
                r.shot('wave-%02d'%level)
        r.idle("g.page==='result'")
        r.p.wait_for_timeout(650)
        if level in (1,3,6,9,10) or level%10==0:r.shot('win-%02d'%level)
        s=r.state()
        assert s['result']['stars']==3
        assert s['hints']==4+level//3
        assert s['open']==min(count,level+1)
        assert s['best']==[3]*level+[0]*(count-level)
        events=r.js("JSON.parse(localStorage.getItem('finds.local.events'))")
        assert events[-1][1:3]==['finish',level]
        opened+=sum(1 for e in events if e[1]=='openShell' and e[2]==level)
        print('LEVEL',level,'completed',n,'moves',s['hints'],'hints',flush=True)
        if level==6:
            p.reload(wait_until='domcontentloaded'); r.wait_ready()
            assert r.js('g.page')=='result' and r.state()==s
        r.btn('Next')
    assert n==1326
    assert r.js('g.page')=='summary'
    r.shot('summary')
    r.btn('Map');r.shot('complete-map')
    r.btn('Back');r.btn('Start');r.shot('return-summary')
    assert r.js('g.page')=='summary'
    event_log=r.js("JSON.parse(localStorage.getItem('finds.local.events'))")
    assert len(event_log)==300 and event_log[-1][1:3]==['next',count]
    assert opened==149
    assert r.js("Array.from(document.fonts).filter(f=>f.family.includes('Nunito') && f.status==='loaded').length")>=2
    assert not r.errors,r.errors
    print('ROUTE OK',len(event_log),'events,',n,'moves',flush=True)
    (OUT/'route.json').write_text(json.dumps({'profile':r.state(),'events':event_log,'errors':r.errors},indent=2))

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--mode',choices=['tap','drag','both'],default='both')
    args.add_argument('--w',type=int,default=390)
    args.add_argument('--h',type=int,default=844)
    args.add_argument('--html',action='store_true')
    a=args.parse_args()
    with sync_playwright() as pw:
        browser,p=open_game(pw,a.w,a.h,html=a.html)
        try:
            route(p,a.mode)
        except Exception:
            screenshot(p,'error')
            raise
        finally:
            browser.close()
