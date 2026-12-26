[CmdletBinding()]
param(
    [ValidateSet('x86_64','arm64-v8a')] [string[]] $Abis = @('x86_64', 'arm64-v8a'),
    [string] $Ndk = "$PSScriptRoot\..\.work\tools\android-ndk-r27c",
    [string] $Cmake = "$PSScriptRoot\..\.work\tools\cmake\bin",
    [string] $Stage = "$PSScriptRoot\..\.work\cpp",
    [int] $Jobs = 4
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot\..").Path
$cm = (Resolve-Path $Cmake).Path
$ndkRoot = (Resolve-Path $Ndk).Path.Replace('\','/')
$native = "$root\game\native\engine\android"
$res = (Resolve-Path "$root\game\build\android").Path.Replace('\','/')
foreach ($abi in $Abis) {
    $out = (New-Item -ItemType Directory -Force "$Stage\$abi").FullName
    $log = "$root\.work\cmake-$abi.log"
    # CMake can shorten clang++.exe to CLANG_~1.EXE for a path with spaces.
    # Specify the driver mode explicitly or the linker omits the C++ runtime.
    & "$cm\cmake.exe" -S $native -B $out -G Ninja "-DCMAKE_MAKE_PROGRAM=$cm\ninja.exe" `
        "-DCMAKE_TOOLCHAIN_FILE=$ndkRoot/build/cmake/android.toolchain.cmake" "-DANDROID_ABI=$abi" `
        -DANDROID_PLATFORM=android-24 "-DANDROID_STL=c++_static" "-DRES_DIR=$res" `
        -DCMAKE_BUILD_TYPE=Release -DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON -DUSE_V8_DEBUGGER=OFF `
        "-DCMAKE_SHARED_LINKER_FLAGS_RELEASE=--driver-mode=g++ -Wl,--gc-sections" `
        -DUSE_EDIT_BOX=OFF -DHIDE_SYMBOLS=ON *> $log
    if ($LASTEXITCODE) { Get-Content $log -Tail 36; throw "CMake configure failed ($abi)" }
    Write-Output "Compiling Cocos $abi with $Jobs jobs"
    & "$cm\cmake.exe" --build $out --target cocos --parallel $Jobs *>> $log
    if ($LASTEXITCODE) { Get-Content $log -Tail 18; throw "Native build failed ($abi)" }
    $so = Get-ChildItem -LiteralPath $out -Filter libcocos.so -Recurse | Select-Object -First 1
    if (!$so) { throw "No libcocos.so in $out" }
    $dest = (New-Item -ItemType Directory -Force "$root\.work\apk\lib\$abi").FullName
    & "$ndkRoot/toolchains/llvm/prebuilt/windows-x86_64/bin/llvm-strip.exe" --strip-unneeded $so.FullName -o "$dest\libcocos.so"
    if ($LASTEXITCODE) { throw 'llvm-strip failed' }
    Get-Item "$dest\libcocos.so" | Select-Object Name, Length
}
