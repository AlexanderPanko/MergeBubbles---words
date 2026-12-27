"""Package the current Cocos web export for the Yandex Games host."""
from pathlib import Path
import html, re, sys, zipfile

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT/'game/build/web-mobile'

def build(output):
    page = (WEB/'index.html').read_text('utf8')
    if page.count("System.import('./index.js')") != 1:
        raise ValueError('Unexpected Cocos web template')
    notices = '\n'.join(html.escape(p.read_text('utf8')) for p in sorted((ROOT/'licenses').glob('*.txt')))
    page = page.replace('<html>', '<html lang="ru">').replace('Cocos Creator | OceanFinds','Море находок')
    page = page.replace('</head>', '''<style>
    html,body,canvas{overscroll-behavior:none;-webkit-touch-callout:none;touch-action:none}
    body{background:#06385e;overflow:hidden}
    #notice{position:fixed;inset:0;display:grid;place-items:center;pointer-events:none;color:white;font:700 20px system-ui}
    </style><script src="/sdk.js"></script></head>''')
    page = page.split('<script>\n    System.import(')[0]
    if 'System.import(' in page: raise ValueError('Unexpected startup script')
    page += '<div id="notice">Загрузка…</div><pre hidden>'+notices+'</pre><script src="ocean.js"></script></body></html>'
    with zipfile.ZipFile(output,'x',zipfile.ZIP_DEFLATED) as archive:
        archive.writestr('index.html',page)
        archive.write(ROOT/'platforms/yandex-games/yandex.js','ocean.js')
        for src in sorted(WEB.rglob('*')):
            if not src.is_file(): continue
            name=src.relative_to(WEB).as_posix()
            if name=='index.html':continue
            if not re.fullmatch(r'[a-zA-Z0-9_./-]+',name) or src.suffix not in {'.css','.js','.json','.png','.jpg','.ttf','.mp3','.bin'}:
                raise ValueError(name)
            archive.write(src,name)
    with zipfile.ZipFile(output) as archive:
        assert archive.testzip() is None
        assert b'oceanPlatform' in archive.read('assets/main/index.js')

if __name__=='__main__':
    build(Path(sys.argv[1]))
