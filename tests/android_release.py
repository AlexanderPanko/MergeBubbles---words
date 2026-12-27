"""Black-box test for a fresh test APK, offline in portrait. No run-as, storage or game API access.

Only the test emulator is targeted. The game must already be on the initial menu with 0 stars.
Finds moving items on screen after each refill, and checks three stars on every result.
"""
import argparse
from functools import lru_cache
import io
import json
import subprocess
import time
from PIL import Image, ImageChops
from android_route import APP, HEIGHT, ROOT, adb, guard, tap, point, start

OUT=ROOT/'.work/release-100'
OUT.mkdir(exist_ok=True,parents=True)
def frame():
    # A slow emulator can time out while compressing a screen. Only repeat the
    # read, never the gesture that caused the change.
    try:
        data=adb('exec-out','screencap','-p',binary=True)
    except subprocess.TimeoutExpired:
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
    r,g,b=rgb(im,33,36)
    return r<65 and 115<g<187 and b>=200 and min(rgb(im,29,36))>230
def star(im,x,y):
    return sum(gold(rgb(im,x+a,y+b)) for a in range(-9,10,3) for b in range(-9,10,3))>18
def result_stars(im):
    center=HEIGHT/2
    if not gold(rgb(im,290,center+124)):return 0
    return sum(star(im,x,center+dy) for x,dy in [(115,-80),(195,-96),(275,-80)])
@lru_cache(maxsize=256)
def samples(key,opening):
    # Compare opaque points of the item, leaving out the chain badge and the rim.
    # The atlas has 6 px padding on each side inside every 224 px cell.
    size=round((42.5 if opening==10 else 51)*1.46*212/224/2)
    with Image.open(ROOT/'art/items'/(key+'.png')) as source:
        icon=source.convert('RGBA')
    icon.thumbnail((size,size),Image.Resampling.LANCZOS)
    points=[]
    for y in range(icon.height):
        for x in range(icon.width):
            dx,dy=x-icon.width//2,y-icon.height//2
            r,g,b,a=icon.getpixel((x,y))
            if a>235 and not (dx>5 and dy>5):
                points.append((dx,dy,(r,g,b)))
    assert points,key
    return points[::max(1,len(points)//48)]

def locate(im,key,opening):
    # Use Pillow's vector operations to score all candidate bubble centres at once.
    # This works across all refill thresholds, shuffled replays and saved positions.
    small=im.convert('RGB').resize((195,round(195*im.height/im.width)))
    left,top,right,bottom=20,round(small.height*.41),175,small.height-72
    size=right-left,bottom-top
    points=samples(key,opening)
    score=Image.new('L',size)
    weights=[round(i*3/len(points)) for i in range(256)]
    for dx,dy,c in points:
        area=small.crop((left+dx,top+dy,right+dx,bottom+dy))
        diff=ImageChops.difference(area,Image.new('RGB',size,c)).convert('L')
        score=ImageChops.add(score,diff.point(weights))
    best=score.getextrema()[0]
    idx=score.tobytes().index(best)
    return point((left+idx%size[0]+.5)*2,(top+idx//size[0]+.5)*2),best/3

def perform(orig,end,drag):
    if drag:adb('shell','input','swipe',*orig,*end,400)
    else:adb('shell','input','tap',*orig,'&&','input','tap',*end)

def find_move(im,m):
    orig,score=locate(im,m['key'],m['openingSize'])
    if m.get('other'):
        dst,other=locate(im,m['other'],m['openingSize'])
        if abs(orig[0]-dst[0])+abs(orig[1]-dst[1])<95:return None
        score=max(score,other)
    else:
        dst=point(m['goal']['x'],m['goal']['y'])
    return (orig,dst) if score<34 else None

def changed(before,after,m,dst):
    if not playing(after):return False
    if m.get('result'):
        return locate(after,m['result'],m['openingSize'])[1]<34
    # A placement changes the contents of the target circle, or replaces it with a tick.
    x,y=dst
    region=(x-62,y-62,x+62,y+62)
    delta=ImageChops.difference(before.crop(region),after.crop(region)).convert('L')
    return sum(delta.histogram()[45:])>400

def route(level=1,played=0,at_menu=True,through=None):
    guard()
    assert 'DEBUGGABLE' not in '\n'.join(l for l in adb('shell','dumpsys','package',APP).splitlines() if 'pkgFlags' in l)
    levels=json.loads(subprocess.check_output(['node',str(ROOT/'tests/android_expected.cjs')]))
    if not 1<=level<=(through if through is not None else len(levels))<=len(levels):
        raise ValueError('Invalid level range')
    if not 0<=played<len(levels[level-1]):
        raise ValueError('Invalid number of moves already made')
    if at_menu:
        assert check_image(home,'menu',35)
        tap(195,HEIGHT*.737)
        time.sleep(1.7)
    for index in range(level-1,len(levels)):
        l=index+1
        moves=levels[index]
        data,im=frame()
        (OUT/('board-%02d.png'%l)).write_bytes(data)
        for k,m in enumerate(moves):
            if l==level and k<played:continue
            label='win-%02d'%l if m['last'] else 'opened-%02d'%l if m['firstWave'] and l>=5 else None
            for retry in range(8):
                targets=find_move(im,m)
                if targets:break
                time.sleep(.26)
                data,im=frame()
            else:
                (OUT/'missing.png').write_bytes(data)
                raise AssertionError(('not found',l,k,m['key'],m.get('other')))
            perform(*targets,(k+l)%2==0)
            time.sleep(1.50 if m['pop'] else 1.32 if m['mayRefill'] else .78 if m.get('other') else .48)
            before=im
            for retry in range(9):
                data,im=frame()
                if (result_stars(im)==3 if m['last'] else changed(before,im,m,targets[1])):break
                time.sleep(.32)
            else:
                if m['last'] and result_stars(im):
                    (OUT/('retry-%02d.png'%l)).write_bytes(data)
                    raise AssertionError(('completed below three stars',l,result_stars(im)))
                (OUT/'unexpected.png').write_bytes(data)
                raise AssertionError(('no progress',l,k,m['key'],m.get('other'),targets))
            if label:(OUT/(label+'.png')).write_bytes(data)
            print(l,k+1,m['key'],'3 stars' if m['last'] else 'ok',flush=True)
        if l==through:
            print('TEST APK OK. Results verified for levels',level,'through',l,flush=True)
            return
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
    print('TEST APK OK. Results verified for levels',level,'through',len(levels),'and final saved',flush=True)
if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--level',type=int,default=1)
    args.add_argument('--through',type=int,help='Stop at the specified victory screen instead of tapping Next')
    args.add_argument('--played',type=int,default=0)
    args.add_argument('--on-board',action='store_true')
    a=args.parse_args()
    route(a.level,a.played,not a.on_board,a.through)
