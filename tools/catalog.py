"""Maintain platform build counters and the local release index."""
import json,re
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
DIST=ROOT/'dist'
COUNTERS=ROOT/'configs/builds.json'

def counters():
    return json.loads(COUNTERS.read_text('utf8')) if COUNTERS.exists() else {}

def update():
    previous=counters()
    lines=['# Море находок · Каталог сборок','',
           'Новые сборки вверху каждой версии. [Архив предыдущих файлов](../VERSIONS.md) · [Инструкция](../docs/BUILD.md)','',
           '| Версия | Площадка | Сборка | Файлы | SHA-256 |','|---|---|---|---|---|']
    entries=[]
    for manifest in DIST.glob('*/*/b*/SHA256SUMS.txt'):
        version,platform,build,_=manifest.relative_to(DIST).parts
        if not re.fullmatch(r'\d+\.\d+\.\d+',version) or not re.fullmatch(r'b\d+',build):continue
        code=int(build[1:])
        previous[platform]=max(code,previous.get(platform,0))
        links=[]
        for path in sorted(manifest.parent.iterdir()):
            if path==manifest:continue
            label={'.html':'Играть в браузере','.zip':'ZIP Яндекс Игр'}.get(path.suffix,'APK RuStore')
            if '-update-test-' in path.name:label='Тест обновления APK'
            if '-demo-' in path.name:label='Демо APK'
            if path.name.endswith('-test.apk'):label='Тестовый APK'
            links.append(f'[{label}]({path.relative_to(DIST).as_posix()})')
        row=f"| {version} | {platform} | {build} | {' · '.join(links)} | [Суммы]({manifest.relative_to(DIST).as_posix()}) |"
        entries.append((tuple(map(int,version.split('.'))),code,row))
    lines.extend(row for _,_,row in sorted(entries,reverse=True))
    for path,text in [(COUNTERS,json.dumps(previous,indent=2,sort_keys=True)),(DIST/'BUILDS.md','\n'.join(lines))]:
        tmp=path.with_suffix('.tmp')
        tmp.write_text(text+'\n','utf8')
        tmp.replace(path)

if __name__=='__main__':update()
