$ErrorActionPreference = "Stop"

$ProjectDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ReleaseDir = Join-Path $ProjectDir "release\v1"
New-Item -ItemType Directory -Force -Path $ReleaseDir | Out-Null

Set-Location $ProjectDir

Write-Host "Checking Expo EAS login..." -ForegroundColor Cyan
npx --yes eas-cli@latest whoami
if ($LASTEXITCODE -ne 0) {
    Write-Host "Please sign in to your Expo account to build the APK:" -ForegroundColor Yellow
    npx --yes eas-cli@latest login
}

Write-Host "Building standalone Android APK (Version 1.0.0)..." -ForegroundColor Cyan
$OutputApk = Join-Path $ReleaseDir "Noor-Ul-Hifz-Lite-v1.0.0.apk"
npx --yes eas-cli@latest build --platform android --profile preview --wait --output $OutputApk

if (Test-Path $OutputApk) {
    Write-Host "Success! APK saved to: $OutputApk" -ForegroundColor Green
} else {
    Write-Host "Build completed. Download the APK from your EAS dashboard into: $ReleaseDir" -ForegroundColor Yellow
}
