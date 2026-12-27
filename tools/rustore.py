"""Sign the current Cocos Android export for RuStore."""
from package import ROOT, VERSION, OUT, call
from pathlib import Path
import distribute
import sys, secrets, hashlib, subprocess

java = Path('C:/Program Files/Android/Android Studio/jbr/bin')
sdk = Path.home()/'AppData/Local/Android/Sdk/build-tools/36.0.0'
vault = ROOT/'.signing'
key = vault/'ocean-release.p12'
password = vault/'password.txt'
alias = 'ocean-release'
if sys.argv[1:] == ['--init']:
    vault.mkdir(exist_ok=False)
    sid = subprocess.check_output(['whoami','/user','/fo','csv','/nh']).decode('ascii','ignore').strip().split(',')[-1].strip('"')
    call('icacls',vault,'/inheritance:r','/grant:r','*'+sid+':(OI)(CI)F')
    password.write_text(secrets.token_hex(32),encoding='ascii')
    call(java/'keytool.exe','-genkeypair','-keystore',key,'-storetype','PKCS12',
         '-storepass:file',password,'-alias',alias,'-keyalg','RSA','-keysize','3072',
         '-validity','15000','-dname','CN=Ocean Finds Release')
if not key.is_file() or not password.is_file():
    sys.exit('Restore .signing from your private backup. Use --init only for the first publication.')
call(sys.executable,'tools/package.py','--unsigned')
dest = ROOT/'dist'/'RuStore'
dest.mkdir(exist_ok=True,parents=True)
apk = dest/f'OceanFinds-{VERSION}-release.apk'
signer = [java/'java.exe','-jar',sdk/'lib/apksigner.jar']
call(*signer,'sign','--ks',key,'--ks-pass','file:.signing/password.txt','--ks-key-alias',alias,
     '--v4-signing-enabled','false','--out',apk,OUT/'aligned.apk')
call(*signer,'verify','--verbose','--print-certs',apk)
call(sdk/'zipalign.exe','-c','-P','16','4',apk)
distribute.APK = apk
distribute.verify_apk()
apk.with_suffix('.sha256').write_text(hashlib.sha256(apk.read_bytes()).hexdigest()+'  '+apk.name+'\n',encoding='ascii')
