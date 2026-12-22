@echo off
setlocal
cd /d "%~dp0"
title LIA Gestos - Windows x64
echo LIA Gestos ^| Controle local do mouse
echo A webcam sera usada apenas nesta janela. Imagens nao sao enviadas.
if /i not "%~1"=="--finger" echo Palma aberta por 1 segundo para ligar ou pausar. F9 pausa. Esc encerra.
echo.
if not defined LOCALAPPDATA goto fail
set "LIA_HOME=%LOCALAPPDATA%\LIA\Gestos\v68"
if not exist "%~dp0bootstrap.py" goto fail
if not exist "%~dp0wheels.json" goto fail
if exist "%LIA_HOME%\python\python.exe" goto start
echo Primeira abertura: baixando o motor local. Aguarde com a internet ligada.
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $d=$env:LIA_HOME; [IO.Directory]::CreateDirectory($d) | Out-Null; $stage=Join-Path $d ([Guid]::NewGuid().ToString('N')); $z=$stage+'.zip'; try { (New-Object Net.WebClient).DownloadFile('https://www.python.org/ftp/python/3.13.16/python-3.13.16-embed-amd64.zip',$z); $sha=[Security.Cryptography.SHA256]::Create(); $actual=[BitConverter]::ToString($sha.ComputeHash([IO.File]::ReadAllBytes($z))).Replace('-',''); $sha.Dispose(); if($actual -ne '97dae5274cc54867065e8d5a3226e48c35017ed332a0fdb0e27d5b5821961297'){throw 'Download do Python invalido'}; [void][Reflection.Assembly]::LoadWithPartialName('System.IO.Compression.FileSystem'); [IO.Compression.ZipFile]::ExtractToDirectory($z,$stage); [IO.Directory]::Move($stage,(Join-Path $d 'python')) } finally { [IO.File]::Delete($z) }"
if errorlevel 1 goto fail
:start
"%LIA_HOME%\python\python.exe" -B -u "%~dp0bootstrap.py" %*
if errorlevel 1 goto fail
exit /b 0
:fail
echo Nao foi possivel iniciar. Extraia o ZIP completo, confira a internet e leia LEIA-ME.txt.
if /i not "%~1"=="--check" if /i not "%~3"=="--check" pause
exit /b 1
