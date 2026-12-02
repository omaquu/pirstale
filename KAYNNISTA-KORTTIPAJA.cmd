@echo off
setlocal
pushd "%~dp0" || exit /b 1
where node.exe >nul 2>nul
if errorlevel 1 (
    echo Node.js puuttuu. Asenna Node.js ja avaa tama tiedosto uudelleen.
    pause
    popd
    exit /b 1
)
echo Pida tama ikkuna auki korttipajan ja OBS-nakyman kayton ajan.
node.exe serve-overlay.mjs --open-viewer
if errorlevel 1 pause
popd
