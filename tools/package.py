"""Assemble a local Cocos Android test APK using only JDK and Android SDK command-line tools."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / 'android'
OUT = ROOT / '.work' / 'apk'
DATA = ROOT / 'game' / 'build' / 'android' / 'data'
KEY = ROOT / '.work' / 'ocean-test.keystore'
VERSION = (ROOT/'VERSION').read_text().strip()

def call(*args, **kw):
    # On Windows aapt2 accepts Unicode working directories but fails to open
    # absolute project paths containing Cyrillic. Feed the SDK relative paths.
    def argument(arg):
        if isinstance(arg, Path) and arg.is_relative_to(ROOT):
            return str(arg.relative_to(ROOT))
        return str(arg)
    subprocess.run([argument(arg) for arg in args], cwd=ROOT, check=True, **kw)

def build_java(java, tools, platform, engine):
    source = engine / 'native/cocos/platform/android/java'
    libs = list((source / 'libs').glob('*.jar'))
    classes = OUT / 'classes'
    gen = OUT / 'generated'
    dex = OUT / 'dex'
    for d in (classes, gen, dex):
        d.mkdir(exist_ok=True, parents=True)
    (gen / 'BuildConfig.java').write_text(
        'package com.cocos.lib; public final class BuildConfig { public static final boolean DEBUG = false; }\n')
    srcs = [APP / 'AppActivity.java', *gen.rglob('*.java'), *(source / 'src').rglob('*.java')]
    cp = os.pathsep.join(map(str, [platform, *libs]))
    call(java/'javac.exe', '-source', '8', '-target', '8', '-encoding', 'UTF-8', '-Xlint:-options',
         '-d', classes, '-cp', cp, *srcs)
    call(java/'jar.exe', 'cf', OUT/'code.jar', '-C', classes, '.')
    call(java/'java.exe', '-cp', tools/'lib/d8.jar', 'com.android.tools.r8.D8', '--release',
         '--min-api', '24', '--lib', platform, '--output', dex, OUT/'code.jar', *libs)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sdk', type=Path, default=Path.home() / 'AppData/Local/Android/Sdk')
    parser.add_argument('--jdk', type=Path, default='C:/Program Files/Android/Android Studio/jbr')
    parser.add_argument('--engine', type=Path, default='C:/ProgramData/cocos/editors/Creator/3.8.8/resources/resources/3d/engine')
    parser.add_argument('--abi', choices=['x86_64', 'arm64-v8a', 'all'], default='all')
    parser.add_argument('--prepare', action='store_true', help='Compile Java only')
    parser.add_argument('--unsigned', action='store_true', help='Stop after zipalign for external signing')
    parser.add_argument('--reuse-java', action='store_true', help='Repackage data when Android resources and Java are unchanged')
    parser.add_argument('--diagnostic', action='store_true', help='Debuggable emulator APK with app-private test data access')
    parser.add_argument('--output', type=Path)
    parser.add_argument('--code', type=int, default=11)
    a = parser.parse_args()
    version = ['--version-code',str(a.code),'--version-name',VERSION]
    java = a.jdk/'bin'
    tools = a.sdk / 'build-tools/36.0.0'
    platform = a.sdk / 'platforms/android-36/android.jar'
    OUT.mkdir(exist_ok=True, parents=True)
    if not a.reuse_java or not (OUT/'dex/classes.dex').exists():
        call(tools/'aapt2.exe', 'compile', '--dir', APP/'res', '-o', OUT/'res.zip')
        call(tools/'aapt2.exe', 'link', '--manifest', APP/'AndroidManifest.xml', *version, '-I', platform,
             '--java', OUT/'generated', '--custom-package', 'com.cocos.lib', '-o', OUT/'resources.apk', OUT/'res.zip')
        build_java(java, tools, platform, a.engine)
    if a.prepare:
        return
    if not (DATA/'main.js').is_file():
        sys.exit('Run the Cocos Android export first')
    abis = ['arm64-v8a','x86_64'] if a.abi == 'all' else [a.abi]
    if a.diagnostic:
        call(tools/'aapt2.exe', 'link', '--manifest', APP/'AndroidManifest.xml', *version, '-I', platform,
             '--debug-mode', '-o', OUT/'diagnostic.apk', OUT/'res.zip')
    archive = OUT/'unsigned.apk'
    shutil.copyfile(OUT / ('diagnostic.apk' if a.diagnostic else 'resources.apk'), archive)
    with zipfile.ZipFile(archive, 'a', zipfile.ZIP_DEFLATED, compresslevel=6) as z:
        z.write(OUT/'dex/classes.dex', 'classes.dex')
        for abi in abis:
            z.write(OUT/'lib'/abi/'libcocos.so', 'lib/'+abi+'/libcocos.so')
        for src in sorted(DATA.rglob('*')):
            if src.is_file() and src.suffix not in ['.map', '.log']:
                store = src.suffix.lower() in ['.mp3','.jpg','.png','.ogg','.wav','.webp']
                z.write(src, 'assets/'+src.relative_to(DATA).as_posix(), zipfile.ZIP_STORED if store else zipfile.ZIP_DEFLATED)
        for lic in (ROOT / 'licenses').glob('*.txt'):
            z.write(lic, 'assets/licenses/' + lic.name)
    call(tools/'zipalign.exe', '-f', '-P', '16', '4', archive, OUT/'aligned.apk')
    if a.unsigned:
        return
    if not KEY.exists():
        call(java/'keytool.exe','-genkeypair','-keystore',KEY,'-alias','androiddebugkey',
             '-keyalg','RSA','-keysize','2048','-validity','3650','-dname','CN=Ocean Finds Local Test',
             '-storepass','android','-keypass','android')
    dest = OUT
    dest.mkdir(exist_ok=True)
    apk = a.output or dest/('OceanFinds-'+VERSION+'-'+('test' if a.abi=='all' else a.abi)+'.apk')
    signer = [java/'java.exe','-jar',tools/'lib/apksigner.jar']
    call(*signer, 'sign', '--ks', KEY, '--ks-pass','pass:android','--ks-key-alias','androiddebugkey',
         '--v4-signing-enabled','false','--out',apk,OUT/'aligned.apk')
    call(*signer, 'verify', '--verbose', apk)
    call(tools/'zipalign.exe', '-c', '-P', '16', '4', apk)
    print(apk, apk.stat().st_size, 'bytes')

if __name__ == '__main__':
    main()
