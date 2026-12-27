"""Gestures on a dedicated, offline 720x1600 Android emulator with the diagnostic APK.

Run npm test beforehand. The SQLite database is only read through run-as.
Start from the title screen, an open board (--page play), or pause (--page pause).
No profile data is injected. Only this test package is ever force-stopped.
"""
import argparse
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import time

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / '.work' / 'android'
OUT.mkdir(exist_ok=True,parents=True)
SDK = Path(os.environ.get('ANDROID_SDK_ROOT') or os.environ.get('ANDROID_HOME') or Path.home()/'AppData/Local/Android/Sdk')
ADB = SDK/'platform-tools'/('adb.exe' if os.name=='nt' else 'adb')
APP = 'ru.oceanfinds.puzzle'
SERIAL = 'emulator-5582'
W,H=720,1600
HEIGHT=390*H/W
def adb(*args, binary=False):
    data = subprocess.run([ADB,'-s',SERIAL,*map(str,args)],check=True,stdout=subprocess.PIPE,timeout=22).stdout
    return data if binary else data.decode('utf-8','replace').strip()
def guard():
    assert adb('shell','getprop','ro.kernel.qemu')=='1', 'A dedicated emulator is required'
    assert f'{W}x{H}' in adb('shell','wm','size').splitlines()[-1]
    assert adb('shell','settings','get','global','airplane_mode_on')=='1', 'Use airplane mode'
def state():
    data=adb('exec-out','run-as',APP,'cat','databases/jsb.sqlite',binary=True)
    if not data.startswith(b'SQLite format'):raise ValueError('Install the diagnostic version and open a level')
    with sqlite3.connect(':memory:') as db:
        db.deserialize(data)
        rows=db.execute("select value from data where key like 'finds.save.%'").fetchall()
        return max((json.loads(json.loads(v)['data']) for v, in rows),key=lambda s:s['rev'])
def after(s):
    end=time.monotonic()+3.8
    while True:
        t=state()
        if t['rev']>s['rev']:
            assert t['rev']==s['rev']+1,(s['rev'],t['rev'])
            return t
        if time.monotonic()>end:return None
        time.sleep(.25)
def screenshot(name):
    (OUT/(name+'.png')).write_bytes(adb('exec-out','screencap','-p',binary=True))
def point(x,y):
    return round(x*W/390),round(y*W/390)
def tap(x,y):
    adb('shell','input','tap',*point(x,y))
def start():
    adb('shell','am','start','-W','-n',APP+'/com.cocos.game.AppActivity')
def restart(s,name):
    adb('shell','am','force-stop',APP)
    assert state()==s
    start()
    time.sleep(8)
    screenshot(name+'-restored')
    assert state()==s
    if s['attempt']:
        tap(195,HEIGHT*.737)
        time.sleep(2.4)
        assert state()==s
        screenshot(name+'-play')
    print('Restored',name,'rev',s['rev'],flush=True)
def move(s,drag,wrong=False):
    a=s['attempt']
    spec=json.loads(subprocess.run(['node',str(ROOT/'tests/android_move.cjs')],input=json.dumps(
        {'attempt':a,'height':HEIGHT}).encode(),stdout=subprocess.PIPE,check=True).stdout)
    orig=point(**spec['from'])
    t=spec['wrong' if wrong else 'goal']
    end=point(t['x'],t['y'])
    for n in range(3):
        if drag or n:
            adb('shell','input','swipe',*orig,*end,400)
        else:
            adb('shell','input','tap',*orig,'&&','input','tap',*end)
        res=after(s)
        if res is not None:break
        print('Retry',a['level'],spec['key'],n+1,flush=True)
        screenshot('retry-%02d-%02d-%d'%(a['level'],len(a['caught']),n))
    assert res is not None,(orig,end,spec)
    if res['attempt']:
        b=res['attempt']
        assert b['caught']==a['caught']+([] if wrong or spec.get('other') else [spec['key']])
        assert b['errors']==a['errors']+int(wrong)
    else:
        assert spec['last'] and res['result']['level']==a['level']
    print('level',a['level'],'rev',res['rev'],spec['key'],'error' if wrong else 'pop' if spec['pop'] else 'ok',flush=True)
    return res,spec

def route(page,interrupt):
    guard()
    if page=='home':
        screenshot('home')
        tap(195,HEIGHT*.737)
        time.sleep(2)
    if page=='pause':
        tap(195,HEIGHT/2-52.5)
        time.sleep(1.0)
    s=state()
    if interrupt and s['attempt'] and s['attempt']['level']==1 and not s['attempt']['errors']:
        s,_=move(s,True,True)
        time.sleep(1.5)
        tap(195,HEIGHT-48-(HEIGHT-625)*.062)
        s=after(s)
        assert s and s['attempt']['hint'] and s['hints']==4
        restart(s,'hint')
    while s['attempt'] or s['result']:
        level=(s['attempt'] or s['result'])['level']
        if s['attempt']:screenshot('level-%02d'%level)
        while s['attempt']:
            s,spec=move(s,len(s['attempt']['caught'])%2==0)
            if interrupt and level==7 and spec['firstWave']:
                restart(s,'wave')
            elif interrupt and level==6 and spec['last']:
                restart(s,'bonus')
            else:
                time.sleep(2.5 if spec['pop'] or level>=9 else 1.1)
            if spec['firstWave'] and level>=5:screenshot('wave-%02d'%level)
        assert s['best'][level-1]>=s['result']['stars']
        assert s['open']>=min(len(s['best']),level+1)
        if interrupt:
            assert s['result']['stars']==(2 if level==1 else 3)
            assert s['hints']==4+level//3
        screenshot('win-%02d'%level)
        print('LEVEL',level,'stars',s['result']['stars'],'hints',s['hints'],flush=True)
        tap(195,HEIGHT/2+124)
        t=after(s)
        if not t:
            tap(195,HEIGHT/2+124)
            t=after(s)
        assert t is not None
        s=t
        time.sleep(1.2)
        assert (s['attempt'] and s['attempt']['level']==level+1) if level<len(s['best']) else not s['attempt']
    screenshot('summary')
    assert all(s['best'])
    assert sorted(s['rewards'])==list(range(3,len(s['best'])+1,3))
    (OUT/'profile.json').write_text(json.dumps(s,indent=2))
    print('ANDROID ROUTE OK',s['best'],s['hints'],s['rev'],flush=True)

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--page',choices=['play','home','pause','result'],default='home')
    args.add_argument('--interrupt',action='store_true')
    a=args.parse_args()
    try:
        route(a.page,a.interrupt)
    except Exception:
        screenshot('error')
        raise
