[CmdletBinding()]
param(
    [ValidateSet('android','web','all','check','offline','rustore','yandex','demo','update-test')] [string] $Target = 'all',
    [string] $Creator = 'C:\ProgramData\cocos\editors\Creator\3.8.8\CocosCreator.exe',
    [string] $Sdk = "$env:USERPROFILE\AppData\Local\Android\Sdk",
    [string] $Ndk = "$PSScriptRoot\.work\tools\android-ndk-r27c",
    [string] $Cmake = "$PSScriptRoot\.work\tools\cmake\bin",
    [string] $Jdk = 'C:\Program Files\Android\Android Studio\jbr',
    [ValidateRange(1,64)] [int] $Jobs = 4,
    [switch] $ReuseNative
)
$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
$oldEngine = $env:COCOS_ENGINE
try {
    New-Item -ItemType Directory -Force .work | Out-Null
    $lock = [IO.File]::Open("$PSScriptRoot/.work/build.lock",'OpenOrCreate','ReadWrite','None')
    $env:COCOS_ENGINE = Join-Path (Split-Path -Parent $Creator) 'resources\resources\3d\engine'
    if (!(Test-Path -LiteralPath '.\node_modules\typescript\package.json') -or !(Test-Path -LiteralPath '.\node_modules\sharp\package.json')) {
        & npm.cmd ci --no-audit --no-fund
        if ($LASTEXITCODE) {throw 'npm ci failed'}
    }
    & python tests/builds.py
    if ($LASTEXITCODE) {throw 'Build numbering tests failed'}
    & npm.cmd test
    if ($LASTEXITCODE) {throw 'Tests failed'}
    & npm.cmd run check
    if ($LASTEXITCODE) {throw 'TypeScript failed'}
    if ($Target -in 'all','android','rustore','offline','demo','update-test') {
        if (!(Test-Path -LiteralPath $Ndk) -and (Test-Path -LiteralPath "$Sdk\ndk\27.2.12479018")) {
            $Ndk = "$Sdk\ndk\27.2.12479018"
        }
        if (!(Test-Path -LiteralPath $Cmake) -and (Test-Path -LiteralPath "$Sdk\cmake\3.22.1\bin")) {
            $Cmake = "$Sdk\cmake\3.22.1\bin"
        }
        if (!(Test-Path -LiteralPath "$Ndk\build\cmake\android.toolchain.cmake") -or !(Test-Path -LiteralPath "$Cmake\cmake.exe")) {
            throw 'NDK r27c and CMake 3.22.1 required. See docs/BUILD.md or run python tools/android_tools.py --fetch'
        }
        & .\tools\export.ps1 -Target android -Creator $Creator -Sdk $Sdk -Ndk $Ndk -Jdk $Jdk
        if ($ReuseNative) {
            foreach ($abi in 'arm64-v8a','x86_64') {
                if (!(Test-Path -LiteralPath ".\.work\apk\lib\$abi\libcocos.so")) {throw "Missing $abi native library. Omit -ReuseNative"}
            }
        } else {
            & .\tools\native.ps1 -Ndk $Ndk -Cmake $Cmake -Jobs $Jobs
        }
    }
    if ($Target -in 'all','web','yandex','offline') {
        & .\tools\export.ps1 -Target web -Creator $Creator
    }
    if ($Target -eq 'check') {return}
    $targets = if ($Target -eq 'all') { @('offline','yandex','rustore') } else { @($Target) }
    foreach ($platform in $targets) {
        & python -X utf8 tools/release.py $platform
        if ($LASTEXITCODE) {throw "Packaging failed: $platform"}
    }
} finally {
    if ($lock) {$lock.Dispose()}
    $env:COCOS_ENGINE = $oldEngine
    Pop-Location
}
