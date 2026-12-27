"""Cocos WebGL integration smoke test. All requests are served from disk, including the reference fixture."""
import argparse
from pathlib import Path
import os
from urllib.parse import unquote, urlsplit
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / '.work' / os.environ.get('OCEAN_SHOTS','shots')
WEB = ROOT / 'game' / 'build' / 'web-mobile'
OUT.mkdir(exist_ok=True,parents=True)
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', str(Path.home() / 'AppData/Local/ms-playwright'))
URL = 'http://ocean.test/'

def latest_html():
    files=(ROOT/'dist').glob('*/Offline/b*/*.html')
    return max(files,key=lambda p:int(p.parent.name[1:]),default=ROOT/'dist/OceanFinds.html')

def local(route,reference,html):
    u=urlsplit(route.request.url)
    if html:
        if u.scheme=='file' and route.request.is_navigation_request():
            route.continue_()
        else:
            print('Unexpected request',route.request.url[:180],flush=True)
            route.abort()
        return
    if u.netloc!='ocean.test':
        route.abort()
        return
    name=unquote(u.path).lstrip('/') or 'index.html'
    target=(WEB/name).resolve()
    if not target.is_relative_to(WEB):
        route.abort()
        return
    if reference and name=='index.html':
        target=ROOT/'.work/ref.html'
    if not target.is_file():
        print('Missing',name,flush=True)
        route.fulfill(status=404)
        return
    typ={'.js':'application/javascript','.html':'text/html; charset=utf-8','.ttf':'font/ttf','.json':'application/json','.css':'text/css'}.get(target.suffix)
    route.fulfill(path=target, content_type=typ)

def open_game(playwright, w, h, reference=False, html=False, ratio=1):
    browser=playwright.chromium.launch(headless=True,args=['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-networking'])
    page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=ratio,has_touch=True,is_mobile=True,locale='ru-RU')
    page.on('console',lambda msg: print(msg.type,msg.text[:270],flush=True) if msg.type!='debug' else None)
    page.on('pageerror',lambda err: print('SCRIPT ERROR',err,flush=True))
    page.route('**/*',lambda route:local(route,reference,html))
    if html:
        page.context.set_offline(True)
    page.goto(latest_html().as_uri() if html else URL, timeout=60000, wait_until='domcontentloaded')
    return browser,page

def screenshot(page,name):
    page.screenshot(path=OUT/(name+'.png'),timeout=20000)
    print('screen',name,flush=True)

def smoke(args):
    with sync_playwright() as pw:
        browser,page=open_game(pw,args.w,args.h,args.reference,args.html,args.ratio)
        page.wait_for_timeout(args.wait)
        if args.reference:
            screenshot(page,'reference')
        else:
            screenshot(page,'menu-'+str(args.w))
            print(page.evaluate("() => [document.title, typeof cc,typeof System,innerWidth,innerHeight,document.querySelector('canvas')?.width]"),flush=True)
            page.touchscreen.tap(args.w/2,args.h*.737)
            page.wait_for_timeout(1450)
            screenshot(page,'game-'+str(args.w))
            print(page.evaluate("() => JSON.stringify(localStorage).slice(0,800)"),flush=True)
        browser.close()

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--reference',action='store_true')
    p.add_argument('--html',action='store_true')
    p.add_argument('--w',type=int,default=390)
    p.add_argument('--h',type=int,default=844)
    p.add_argument('--ratio',type=float,default=1)
    p.add_argument('--wait',type=int,default=7000)
    smoke(p.parse_args())
