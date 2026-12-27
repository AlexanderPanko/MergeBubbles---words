[CmdletBinding()]
param(
    [ValidateSet('web','android')] [string] $Target = 'android',
    [string] $Creator = 'C:\ProgramData\cocos\editors\Creator\3.8.8\CocosCreator.exe',
    [string] $Sdk = "$env:USERPROFILE\AppData\Local\Android\Sdk",
    [string] $Ndk = "$PSScriptRoot\..\.work\tools\android-ndk-r27c",
    [string] $Jdk = 'C:\Program Files\Android\Android Studio\jbr'
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot\..").Path
$work = New-Item -ItemType Directory -Force "$root\.work"
$project = Join-Path $root 'game'
$config = Join-Path $PSScriptRoot "build-$Target.json"
if ($Target -eq 'android') {
    $env:ANDROID_SDK_ROOT = $env:ANDROID_HOME = (Resolve-Path $Sdk).Path
    $env:NDK_ROOT = $env:ANDROID_NDK_ROOT = $env:ANDROID_NDK_HOME = (Resolve-Path $Ndk).Path
    $env:JAVA_HOME = (Resolve-Path $Jdk).Path
    $options = Get-Content -LiteralPath $config -Raw | ConvertFrom-Json
    $options.packages.android | Add-Member -NotePropertyMembers @{
        sdkPath = $env:ANDROID_HOME
        ndkPath = $env:ANDROID_NDK_ROOT
        javaHome = $env:JAVA_HOME
        javaPath = $env:JAVA_HOME
    }
    $config = Join-Path $work.FullName 'android-local.json'
    [IO.File]::WriteAllText($config, ($options | ConvertTo-Json -Depth 12), [Text.UTF8Encoding]::new($false))
}
$log = Join-Path $work.FullName "creator-$Target"
$arguments = @('--project', ('"' + $project + '"'), '--build', ('"configPath=' + $config + '"'))
$p = Start-Process -FilePath $Creator -ArgumentList $arguments -WindowStyle Hidden -PassThru -RedirectStandardOutput "$log.log" -RedirectStandardError "$log-errors.log"
$p.WaitForExit()
Get-Content "$log.log" -Tail 10
Get-Content "$log-errors.log" -Tail 8
if ($p.ExitCode -notin 0,36 -or !(Select-String -Quiet -Path "$log.log" -Pattern 'build Task .* Finished in')) {
    throw "Creator failed (exit $($p.ExitCode)). See $log.log and $log-errors.log"
}
# Use the engine's zero-duration splash setting in both distributable exports.
$data = if ($Target -eq 'android') { 'android/data' } else { 'web-mobile' }
$settingsPath = Join-Path $project "build/$data/src/settings.json"
& node -e "const fs=require('node:fs'),p=process.argv[1],s=JSON.parse(fs.readFileSync(p,'utf8'));s.splashScreen={totalTime:0,logo:{type:'none'},background:{type:'none'}};fs.writeFileSync(p,JSON.stringify(s));" $settingsPath
if ($LASTEXITCODE) {throw 'Failed to configure startup screen'}
