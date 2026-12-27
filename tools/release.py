"""Package one platform into a new build directory. Never replace previous builds."""
import argparse, hashlib, json, os, re, subprocess, sys, tempfile, zipfile
from pathlib import Path
import catalog, distribute, yandex

ROOT=Path(__file__).resolve().parents[1]
DIST=ROOT/'dist'
VERSION=(ROOT/'VERSION').read_text().strip()
if not re.fullmatch(r'\d+\.\d+\.\d+',VERSION):
    raise ValueError('VERSION must contain major.minor.patch')

def number(config):
    # All Android tests use the same test key and package, so upgrades share a counter.
    names=['Offline','AndroidTest'] if config['folder'] in ('Offline','AndroidTest') else [config['folder']]
    saved=catalog.counters()
    codes=[config['firstBuild']-1]+[saved.get(name,0) for name in names]
    for folder in (path for name in names for path in DIST.glob('*/'+name+'/b*')):
        if re.fullmatch(r'b\d+',folder.name):
            codes.append(int(folder.name[1:]))
    return max(codes)+1

def checksum(p):
    with p.open('rb') as binary:
        return hashlib.file_digest(binary,'sha256').hexdigest()

def verify_legacy():
    manifest=DIST/'0.3.4/Archive/legacy.sha256'
    rows=manifest.read_text('utf8').splitlines()
    for line in rows:
        digest,name=line.split('  ',1)
        if checksum(ROOT/name)!=digest:raise ValueError(name)
    print('Original files verified:',len(rows))

def run(*args):
    subprocess.run(args,cwd=ROOT,check=True)

def build(target):
    name={'yandex':'yandex-games','demo':'android-test','update-test':'android-test','web':'offline','android':'offline'}.get(target,target)
    config=json.loads((ROOT/'configs'/f'{name}.json').read_text('utf8'))
    if not re.fullmatch('[A-Za-z0-9_-]+',config['folder']):raise ValueError('Invalid folder')
    code=number(config)
    dest=DIST/VERSION/config['folder']/f'b{code}'
    dest.parent.mkdir(parents=True,exist_ok=True)
    tag={'web':'offline','android':'offline','demo':'rustore-demo'}.get(target,target)
    base=f'OceanFinds-{VERSION}-{tag}-b{code}'
    with tempfile.TemporaryDirectory(dir=ROOT/'.work') as tmp:
        stage=Path(tmp)
        local=stage.relative_to(ROOT)
        if target=='yandex':
            yandex.build(stage/(base+'.zip'))
        if target in ('web','offline'):
            run('node','platforms/offline/standalone.cjs',local/(base+'.html'))
        if target in ('android','offline'):
            apk=local/(base+'-test.apk')
            run(sys.executable,'tools/package.py','--engine',os.environ['COCOS_ENGINE'],'--jdk',os.environ['JAVA_HOME'],
                '--sdk',os.environ['ANDROID_HOME'],'--code',str(code),'--output',apk)
            distribute.APK=ROOT/apk
            distribute.verify_apk()
        if target in ('rustore','demo','update-test'):
            apk=local/(base+'.apk')
            args=['pwsh','-NoProfile','-File','tools/build-ads.ps1','-OutFile',str(apk),'-Code',str(code)]
            if target=='demo':args.append('-Demo')
            if target=='update-test':args.append('-UpdateTest')
            run(*args)
            with zipfile.ZipFile(ROOT/apk) as z:
                if z.testzip() or z.read('assets/assets/main/index.js')!=(ROOT/'game/build/android/data/assets/main/index.js').read_bytes():
                    raise ValueError('RuStore APK does not match the Android export')
        sums=''.join(checksum(p)+'  '+p.name+'\n' for p in sorted(stage.iterdir()))
        if not sums:raise ValueError('Empty build')
        (stage/'SHA256SUMS.txt').write_text(sums,'ascii')
        stage.rename(dest)
    catalog.update()
    print(dest)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('target',choices=['android','web','offline','rustore','demo','update-test','yandex','verify'])
    target=parser.parse_args().target
    if target=='verify':verify_legacy()
    else:build(target)
