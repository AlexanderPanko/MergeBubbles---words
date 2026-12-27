"""Verify the assembled test build and package only distributable project files."""
import hashlib
import json
from pathlib import Path
import re
import struct
import zipfile

ROOT=Path(__file__).resolve().parents[1]
DIST=ROOT/'dist'
VERSION=json.loads((ROOT/'package.json').read_text(encoding='utf-8'))['version']
NAME='OceanFinds-'+VERSION
APK=DIST/(NAME+'-test.apk')
HTML=DIST/'OceanFinds.html'
PREVIEW=DIST/'OceanLevels.html'
GALLERY=DIST/'OceanGallery.html'
SOURCE=DIST/(NAME+'-source.zip')
FILES=['README.md','build.ps1','.gitignore','package.json','package-lock.json','game/package.json','game/tsconfig.json']
DIRS=['android','art','docs','game/assets','game/settings','game/.creator','licenses','tests','tools']

def verify_elf(blob,abi):
    assert blob[:6]==b'\x7fELF\x02\x01'
    assert struct.unpack_from('<H',blob,18)[0]=={'x86_64':62,'arm64-v8a':183}[abi]
    offset=struct.unpack_from('<Q',blob,32)[0]
    entry_size,count=struct.unpack_from('<HH',blob,54)
    sizes=[]
    for i in range(count):
        pt=offset+i*entry_size
        if struct.unpack_from('<I',blob,pt)[0]==1:
            sizes.append(struct.unpack_from('<Q',blob,pt+48)[0])
    assert sizes and min(sizes)>=16384,(abi,sizes)
    print(abi,'PT_LOAD alignments',sizes)

def verify_apk():
    data=ROOT/'game/build/android/data'
    with zipfile.ZipFile(APK) as apk:
        assert apk.testzip() is None
        names=set(apk.namelist())
        assert len(names)==len(apk.namelist())
        assert {'AndroidManifest.xml','classes.dex','resources.arsc','assets/main.js',
                'assets/licenses/Nunito-OFL.txt','assets/licenses/Cocos-engine.txt'}<=names
        abis=['arm64-v8a','x86_64']
        assert {k for k in names if k.endswith('.so')}=={'lib/'+a+'/libcocos.so' for a in abis}
        for abi in abis:
            verify_elf(apk.read('lib/'+abi+'/libcocos.so'),abi)
        assert not any(n.lower().endswith(('.keystore','.jks','.map','.html','.zip','.pem')) for n in names)
        assert sum(n.lower().endswith('.mp3') for n in names)==6
        assert sum(n.lower().endswith('.ttf') for n in names)==2
        if data.exists():
            files=[f for f in data.rglob('*') if f.is_file() and f.suffix not in ['.map','.log']]
            assert all(f.read_bytes()==apk.read('assets/'+f.relative_to(data).as_posix()) for f in files)
            print('Cocos Android files match the export:',len(files))
        for filename in names:
            if re.match(r'^assets/assets/(main|internal)/.*\.js$',filename):
                assert not re.search(rb'superHtml|Play Now|play\.google\.com|apps\.apple\.com',apk.read(filename),re.I)
    print('APK OK:',APK.name)
def source_zip():
    paths=[ROOT/f for f in FILES]
    for folder in DIRS:
        paths.extend(f for f in (ROOT/folder).rglob('*') if f.is_file()
                      and not {'__pycache__','.gradle','build'}.intersection(f.parts)
                      and f.name!='local.properties' and f.suffix not in ['.pyc','.log'])
    blocked={'.work','build','profiles','library','temp','node_modules','.git','.idea','.codex'}
    with zipfile.ZipFile(SOURCE,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for f in sorted(paths):
            name=f.relative_to(ROOT)
            assert not f.is_symlink() and f.resolve().is_relative_to(ROOT)
            assert not blocked.intersection(name.parts),name
            assert not name.name.startswith('.env')
            assert name.suffix.lower() not in ['.keystore','.jks','.p12','.pem','.so','.exe','.apk','.db','.sqlite']
            z.write(f,'OceanFinds/'+name.as_posix())
    with zipfile.ZipFile(SOURCE) as z:
        assert z.testzip() is None
        assert len(z.namelist())==len(set(z.namelist()))
        assert 'OceanFinds/game/assets/scene.scene' in z.namelist()
        assert sum(n.startswith('OceanFinds/art/items/') and n.endswith('.png') for n in z.namelist())==115
        print('Source archive OK:',len(z.namelist()),'files')
if __name__=='__main__':
    verify_apk()
    if not HTML.exists() or HTML.stat().st_size<1_000_000:raise FileNotFoundError('Run npm run preview')
    source_zip()
    lines=[]
    for f in [APK,HTML,SOURCE]+[p for p in (PREVIEW,GALLERY) if p.is_file()]:
        with f.open('rb') as binary:
            lines.append(hashlib.file_digest(binary,'sha256').hexdigest()+'  '+f.name)
        print(f.name,f.stat().st_size,'bytes')
    (DIST/'SHA256SUMS.txt').write_text('\n'.join(lines)+'\n',encoding='ascii')
