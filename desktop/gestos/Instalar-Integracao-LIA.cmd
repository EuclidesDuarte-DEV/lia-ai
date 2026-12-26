@echo off
setlocal
cd /d "%~dp0"
if not exist "%~dp0Iniciar-LIA-Gestos.cmd" goto fail
echo Integracao opcional: permitir que o site LIA abra o controle local de gestos.
echo Nenhum controle sera iniciado automaticamente. O navegador pedira confirmacao.
choice /C SN /M "Registrar a integracao somente para este usuario"
if errorlevel 2 exit /b 0
set "LIA_GESTOS_LAUNCHER=%~dp0Iniciar-LIA-Gestos.cmd"
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $root='HKCU:\Software\Classes\lia-gestos'; New-Item -Path ($root+'\shell\open\command') -Force | Out-Null; Set-Item -Path $root -Value 'URL:LIA Gestos'; New-ItemProperty -Path $root -Name 'URL Protocol' -Value '' -PropertyType String -Force | Out-Null; $cmd='"'+$env:LIA_GESTOS_LAUNCHER+'" --dwell-click'; Set-Item -Path ($root+'\shell\open\command') -Value $cmd; Write-Host 'Integracao instalada. Abra a LIA e clique em Iniciar gestos no Windows.'"
if errorlevel 1 goto fail
exit /b 0
:fail
echo Nao foi possivel registrar a integracao.
pause
exit /b 1
