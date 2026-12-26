"""Install the two optional, pinned Android build tools into the project only (Windows x64)."""
import argparse
import hashlib
from pathlib import Path
import shutil
import urllib.request
import zipfile

BASE=Path(__file__).resolve().parents[1]/'.work/tools'
SOURCES=[
    ('android-ndk-r27c-windows.zip','27e49f11e0cee5800983d8af8f4acd5bf09987aa6f790d4439dda9f3643d2494',
     '.', 'android-ndk-r27c/build/cmake/android.toolchain.cmake'),
    ('cmake-3.22.1-windows.zip','c9a9d568452a20cf27d703cb21ef9529dd67bda6be048c4d4b884acb3ac3a2b8',
     'cmake','cmake/bin/cmake.exe'),
]
def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f,'sha256').hexdigest()
def setup(fetch=False):
    for filename,checksum,folder,expected in SOURCES:
        archive=BASE/filename
        if not archive.exists() and (BASE/expected).is_file():
            print('Already installed:',expected)
            continue
        if not archive.exists():
            if not fetch:
                raise SystemExit('Missing '+filename+'. Use --fetch to download into .work/tools')
            BASE.mkdir(exist_ok=True,parents=True)
            partial=archive.with_suffix('.partial')
            url='https://dl.google.com/android/repository/'+filename
            print('Downloading',url,flush=True)
            with urllib.request.urlopen(url,timeout=120) as src, partial.open('wb') as out:
                shutil.copyfileobj(src,out)
            if digest(partial)!=checksum:
                raise ValueError('Checksum mismatch: '+filename)
            partial.replace(archive)
        if digest(archive)!=checksum:
            raise ValueError('Checksum mismatch: '+filename)
        print('SHA-256 OK',filename)
        if not (BASE/expected).is_file():
            dest=BASE/folder
            dest.mkdir(exist_ok=True,parents=True)
            with zipfile.ZipFile(archive) as z:
                if any(not (dest/p).resolve().is_relative_to(dest.resolve()) for p in z.namelist()):
                    raise ValueError('Unexpected archive path')
                z.extractall(dest)
        if not (BASE/expected).is_file():
            raise SystemExit('Missing '+expected)
if __name__=='__main__':
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('--fetch',action='store_true',help='Allow downloads from the Android SDK repository')
    setup(args.parse_args().fetch)
