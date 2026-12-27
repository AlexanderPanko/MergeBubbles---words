param(
    [Parameter(Mandatory)][string]$OutFile,
    [Parameter(Mandatory)][int]$Code,
    [switch]$Demo,[switch]$UpdateTest
)
$ErrorActionPreference='Stop'
$config=Get-Content configs/rustore.json -Raw | ConvertFrom-Json
$gradle=(Get-ChildItem "$env:USERPROFILE\.gradle\wrapper\dists\gradle-9.6.0-bin" -Recurse -Filter gradle.bat | Select-Object -First 1).FullName
if(!$gradle){throw 'Gradle 9.6.0 required'}
New-Item -ItemType Directory -Force .work/ads/java,.work/ads/assets/licenses | Out-Null
Copy-Item android/AppActivity.java .work/ads/java -Force
Copy-Item licenses/*.txt .work/ads/assets/licenses -Force
$options=@("-PoceanCode=$Code")
if(!$Demo){
    if($config.interstitial -notmatch '^R-M-\d+-\d+$' -or $config.rewarded -notmatch '^R-M-\d+-\d+$' -or $config.interstitial -eq $config.rewarded){
        throw 'Supply two distinct R-M-...-... ad unit IDs'
    }
    $options+=@("-Pinterstitial=$($config.interstitial)","-Prewarded=$($config.rewarded)")
}
& $gradle -p android/ads assembleRelease --console=plain @options
if($LASTEXITCODE){throw 'Gradle failed'}
& ./tools/sign-ads.ps1 -Production:(!$Demo -and !$UpdateTest) -UpdateTest:$UpdateTest -OutFile $OutFile -Code $Code
