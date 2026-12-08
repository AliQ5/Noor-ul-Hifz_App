$ErrorActionPreference = "Stop"

$ProjectDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ReleaseDir = Join-Path $ProjectDir "release\v1"
New-Item -ItemType Directory -Force -Path $ReleaseDir | Out-Null

$env:JAVA_HOME = 'F:\AndroidDev\jdk17'
$env:ANDROID_HOME = 'F:\AndroidDev\sdk'
$env:ANDROID_SDK_ROOT = 'F:\AndroidDev\sdk'
$env:GRADLE_USER_HOME = 'F:\AndroidDev\gradle-home'
$env:TEMP = 'F:\AndroidDev\temp'
$env:TMP = 'F:\AndroidDev\temp'
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"

Set-Location (Join-Path $ProjectDir "android")
.\gradlew.bat assembleRelease --no-daemon "-PreactNativeArchitectures=armeabi-v7a,arm64-v8a"
if ($LASTEXITCODE -ne 0) {
    throw "Gradle assembleRelease failed with exit code $LASTEXITCODE"
}

$SrcApk = Join-Path $ProjectDir "android\app\build\outputs\apk\release\app-release.apk"
$DstApk = Join-Path $ReleaseDir "Noor-Ul-Hifz-Lite-v1.0.0.apk"
Copy-Item -Path $SrcApk -Destination $DstApk -Force

Write-Host "APK built and saved to: $DstApk" -ForegroundColor Green
