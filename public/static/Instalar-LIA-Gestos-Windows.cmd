@echo off
setlocal
title LIA AI - Instalador visual
set "LIA_INSTALLER=%TEMP%\LIA-Gestos-Instalador.ps1"
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; Invoke-WebRequest -UseBasicParsing 'https://raw.githubusercontent.com/EuclidesDuarte-DEV/lia-ai/bdd192915624e1955960c606dda709d1fb56ff59/public/static/Instalar-LIA-Gestos-Windows.ps1' -OutFile $env:LIA_INSTALLER"
if errorlevel 1 (
 echo Nao foi possivel abrir o instalador. Verifique sua internet.
 pause
 exit /b 1
)
start "" powershell.exe -NoProfile -STA -WindowStyle Hidden -ExecutionPolicy Bypass -File "%LIA_INSTALLER%"
exit /b 0
