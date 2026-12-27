param([switch]$Production,[switch]$UpdateTest,[Parameter(Mandatory)][string]$OutFile,[int]$Code)
$ErrorActionPreference='Stop'
Push-Location "$PSScriptRoot\.."
try {
    $java="$env:JAVA_HOME/bin/java.exe"
    $tools="$env:ANDROID_HOME\build-tools\36.0.0"
    $inputApk='android/ads/build/outputs/apk/release/OceanAds-release-unsigned.apk'
    $manifest=Get-Content android/ads/build/outputs/apk/release/output-metadata.json -Raw | ConvertFrom-Json
    if($manifest.elements[0].versionName -ne (Get-Content VERSION) -or $manifest.elements[0].versionCode -ne $Code){throw 'Wrong Android version'}
    $out=$OutFile
    if(Test-Path -LiteralPath $out){throw 'Output already exists'}
    $cfg=Get-Content android/ads/build/generated/source/buildConfig/release/com/cocos/lib/BuildConfig.java -Raw
    if($Production -or $UpdateTest){
        if($cfg -match 'demo-' -or ($cfg -split 'R-M-').Count -lt 3){throw 'Real Yandex IDs required'}
    }
    if($Production){
        $key='.signing/ocean-release.p12'
        $pw='file:.signing/password.txt'
        $aliasName='ocean-release'

    }else{
        if(!$UpdateTest -and ($cfg -notmatch 'demo-rewarded-yandex' -or $cfg -notmatch 'demo-interstitial-yandex')){throw 'Demo IDs required'}
        $key='.work/ocean-test.keystore'
        $pw='pass:android'
        $aliasName='androiddebugkey'

    }
    & $java -jar "$tools/lib/apksigner.jar" sign --ks $key --ks-pass $pw --ks-key-alias $aliasName --v4-signing-enabled false --out $out $inputApk
    if($LASTEXITCODE){throw 'Signing failed'}
    & $java -jar "$tools/lib/apksigner.jar" verify --verbose $out
    if($LASTEXITCODE){throw 'Verification failed'}
    & "$tools/zipalign.exe" -c -P 16 4 $out
    if($LASTEXITCODE){throw 'Alignment failed'}
    Get-FileHash $out
}finally { Pop-Location }
