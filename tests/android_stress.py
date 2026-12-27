"""Run after diagnostic android_route.py at the world summary. Uses only emulator-5582."""
import json
import re
import subprocess
import time
from android_route import (ADB, APP, HEIGHT, OUT, ROOT, SERIAL, adb, after, guard, move, point,
                           start, state, tap, screenshot, restart)

report = {'frames':{},'PSS_kB':[]}
def save():
    (OUT/'stress.json').write_text(json.dumps(report,indent=2))
def memory():
    msg=adb('shell','dumpsys','meminfo',APP)
    match=re.search(r'TOTAL PSS:\s*(\d+)',msg)
    if not match:raise ValueError('No PSS reported')
    result=int(match[1])
    print('PSS',result,'kB',flush=True)
    report['PSS_kB'].append(result)
    save()

def layer():
    lines=adb('shell','dumpsys','SurfaceFlinger','--list')
    return re.search(r'([a-f0-9]+ SurfaceView\[ru\.oceanfinds\.puzzle/com\.cocos\.game\.AppActivity\]\(BLAST\)#\d+)',lines)[1]
def frame_times(surface):
    out=adb('shell',"dumpsys SurfaceFlinger --latency '"+surface+"'")
    return sorted({int(row.split()[1]) for row in out.splitlines()[1:] if len(row.split())==3 and 0<int(row.split()[1])<2**62})
def measure(name,run):
    surface=layer()
    previous=frame_times(surface)[-1]
    result=run()
    stamps=[t for t in frame_times(surface) if t>previous]
    assert len(stamps)>3,name
    dt=[(b-a)/1e6 for a,b in zip(stamps,stamps[1:])]
    p95=sorted(dt)[int(.95*(len(dt)-1))]
    summary=dict(frames=len(stamps),duration_s=round(sum(dt)/1000,3),
                 mean_fps=round(1000*len(dt)/sum(dt),1),p95_ms=round(p95,1),worst_ms=round(max(dt),1))
    print(name,summary,flush=True)
    report['frames'][name]=summary
    save()
    return result

def replays():
    s=state()
    assert all(s['best']) and not s['attempt'] and not s['result']
    tap(195,HEIGHT/2+121)
    time.sleep(1.6)
    screenshot('full-map')
    # Return from the last leg to the introductory leg used for the replay test.
    for _ in range((len(s['best'])-1)//10):
        tap(99,40)
        time.sleep(.6)
    tap(91,HEIGHT*.853-6)
    s=after(s)
    assert s and s['attempt']['level']==9
    time.sleep(2)
    measure('board-9',lambda:time.sleep(3))
    memory()
    for i in range(10):
        tap(37,38)
        t=after(s)
        assert t and t['attempt']['id']==s['attempt']['id']
        time.sleep(.5)
        tap(195,HEIGHT/2+86.5)
        time.sleep(.7)
        tap(195,HEIGHT/2+102.5)
        s=after(t)
        assert s and s['attempt']['level']==9 and s['attempt']['id']!=t['attempt']['id']
        assert s['best']==t['best'] and s['hints']==t['hints'] and s['rewards']==t['rewards']
        time.sleep(1.2)
        print('Replay',i+1,flush=True)
        memory()
    measure('board-9-after-10',lambda:time.sleep(3))
    screenshot('dense-10')
    return s
def interrupt_drag(s):
    spec=json.loads(subprocess.run(['node',str(ROOT/'tests/android_move.cjs')],input=json.dumps(
        {'attempt':s['attempt'],'height':HEIGHT}).encode(),stdout=subprocess.PIPE,check=True).stdout)
    orig=point(**spec['from'])
    t=spec['goal']
    end=point(t['x'],t['y'])
    proc=subprocess.Popen([ADB,'-s',SERIAL,'shell','input','swipe',*map(str,orig),*map(str,end),'6000'])
    time.sleep(1.1)
    screenshot('drag')
    adb('shell','am','force-stop',APP)
    proc.wait(timeout=12)
    assert state()==s
    restart(s,'drag')
def background(s):
    adb('shell','input','keyevent','KEYCODE_HOME')
    deadline=time.monotonic()+14
    while True:
        time.sleep(.65)
        t=state()
        if t['rev']>s['rev'] or time.monotonic()>deadline: break
    assert t['rev']==s['rev']+1 and t['attempt']['id']==s['attempt']['id']
    assert t['attempt']['caught']==s['attempt']['caught']
    start()
    time.sleep(3)
    screenshot('after-home')
    tap(195,HEIGHT/2-52.5)
    time.sleep(1)
    return t
def wave(s):
    # Stop immediately before the move that frees the two shells.
    while True:
        step=json.loads(subprocess.run(['node',str(ROOT/'tests/android_move.cjs')],input=json.dumps(
            {'attempt':s['attempt'],'height':HEIGHT}).encode(),stdout=subprocess.PIPE,check=True).stdout)
        if step['firstWave']:break
        s,fx=move(s,False)
        time.sleep(1.6)
    def pop():
        out,fx=move(s,True)
        assert fx['firstWave']
        time.sleep(1.95)
        return out
    s=measure('two-shells',pop)
    time.sleep(1.4)
    screenshot('two-shells')
    while s['attempt']:
        s,fx=move(s,False)
        time.sleep(3.0 if fx['pop'] else .92)
    assert s['result']['bonus']==0
    assert s['best'][8]==3
    measure('result',lambda:time.sleep(3))
    screenshot('replay-result')
    restart(s,'result')
    return s

if __name__=='__main__':
    guard()
    try:
        s=replays()
        interrupt_drag(s)
        s=background(s)
        s,_=move(s,True,True)
        restart(s,'mistake')
        assert s['attempt']['errors']==1
        final=wave(s)
        assert final['hints']==s['hints'] and final['result']['stars']==2
        print('STRESS OK',final['rev'],flush=True)
    except Exception:
        screenshot('stress-error')
        raise
