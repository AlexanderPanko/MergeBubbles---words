"""Black-box test for a fresh test APK, offline in portrait. No run-as, storage or game API access.

Only the test emulator is targeted. The game must already be on the initial menu with 0 stars.
Checks the progress meter after each gesture and the three gold stars on all ten results.
"""
import argparse
import io
import json
import subprocess
import time
from PIL import Image
from android_route import APP, HEIGHT, ROOT, adb, guard, tap, point, start

OUT=ROOT/'.work/release'
OUT.mkdir(exist_ok=True,parents=True)
def frame():
    data=adb('exec-out','screencap','-p',binary=True)
    im=Image.open(io.BytesIO(data))
    im.load()
    return data,im
def check_image(test, name=None, timeout=16):
    deadline=time.monotonic()+timeout
    while True:
        data,im=frame()
        if test(im):
            if name:(OUT/(name+'.png')).write_bytes(data)
            return True
        if time.monotonic()>=deadline:
            (OUT/('check-'+(name or 'last')+'.png')).write_bytes(data)
            return False
        time.sleep(.45)
def rgb(im,x,y):
    return im.getpixel(point(x,y))[:3]
def gold(p):
    r,g,b=p
    return r>=220 and g>100 and b<100
def home(im):
    return gold(rgb(im,310,HEIGHT*.737)) and gold(rgb(im,80,HEIGHT*.737))
def playing(im):
    r,g,b=rgb(im,36,37)
    return r<65 and 115<g<187 and b>=200
def star(im,x,y):
    return sum(gold(rgb(im,x+a,y+b)) for a in range(-9,10,3) for b in range(-9,10,3))>18
def win(im):
    center=HEIGHT/2
    return (gold(rgb(im,290,center+124)) and
            all(star(im,x,center+dy) for x,dy in [(115,-80),(195,-96),(275,-80)]))
def progress(im,n,length):
    if not playing(im):return False
    # Sample points under and beside the overlaid numbers, inside the newly green segment.
    end=93.5+203*n/length
    for x in range(round(end-13),round(end-4)):
        for y in range(72,85):
            r,g,b=rgb(im,x,y)
            if r>55 and g>185 and b<138 and g>r+38:return True
    return False
def perform(move,drag):
    orig=point(**move['from'])
    end=point(move['goal']['x'],move['goal']['y'])
    if drag:adb('shell','input','swipe',*orig,*end,400)
    else:adb('shell','input','tap',*orig,'&&','input','tap',*end)
def route(level=1,played=0,at_menu=True):
    guard()
    assert 'DEBUGGABLE' not in '\n'.join(l for l in adb('shell','dumpsys','package',APP).splitlines() if 'pkgFlags' in l)
    levels=json.loads(subprocess.check_output(['node',str(ROOT/'tests/android_expected.cjs')]))
    if at_menu:
        assert check_image(home,'menu',35)
        tap(195,HEIGHT*.737)
        time.sleep(1.7)
    for index in range(level-1,len(levels)):
        l=index+1
        moves=levels[index]
        if l==6 and not played:
            time.sleep(1)
        else:
            assert check_image(playing,'board-%02d'%l)
        placements=sum(not m.get('other') for m in moves)
        for k,m in enumerate(moves):
            if l==level and k<played:continue
            n=sum(not step.get('other') for step in moves[:k+1])
            label='win-%02d'%l if m['last'] else 'opened-%02d'%l if m['firstWave'] and l>=5 else None
            expected=win if m['last'] else playing if m.get('other') else lambda im:progress(im,n,placements)
            for retry in range(3):
                perform(m,retry>0 or (k+l)%2==0)
                time.sleep(2.8 if m['pop'] or l>=9 else 1.3 if m.get('other') else .7)
                if check_image(expected,label,6):break
                print('Retry',l,n,flush=True)
            else:raise AssertionError((l,n,m['key']))
            print(l,n,m['key'],'3 stars' if m['last'] else 'ok',flush=True)
        tap(195,HEIGHT/2+124)
        time.sleep(1.6)
    def summary(im):
        return (rgb(im,48,295)[0]>190 and gold(rgb(im,80,HEIGHT/2+121)) and
                gold(rgb(im,285,HEIGHT/2+121)) and rgb(im,110,HEIGHT/2+191)[2]>190)
    assert check_image(summary,'summary')
    tap(195,HEIGHT/2+121)
    time.sleep(2)
    (OUT/'map.png').write_bytes(frame()[0])
    adb('shell','am','force-stop',APP)
    start()
    assert check_image(home,'completed-menu',35)
    tap(195,HEIGHT*.737)
    time.sleep(1.5)
    assert check_image(summary,'summary-after-relaunch',15)
    print('TEST APK OK. 10 levels, 30 stars, final saved',flush=True)
if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--level',type=int,default=1)
    args.add_argument('--played',type=int,default=0)
    args.add_argument('--on-board',action='store_true')
    a=args.parse_args()
    route(a.level,a.played,not a.on_board)
