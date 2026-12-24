@echo off
setlocal
title LIA AI - Integracao de gestos para Windows
echo.
echo LIA AI - Gestos em todas as abas e aplicativos Windows
echo Esta instalacao e opcional e funciona somente no seu usuario.
echo Os arquivos oficiais serao baixados do GitHub para %%LOCALAPPDATA%%\LIA\Gestos\integracao.
echo O controlador usa sua webcam localmente e pode mover o mouse em outros aplicativos.
echo Nenhum controle sera iniciado sem sua autorizacao.
echo.
choice /C SN /M "Instalar a integracao local"
if errorlevel 2 exit /b 0
if not defined LOCALAPPDATA goto fail
set "LIA_GESTOS_DIR=%LOCALAPPDATA%\LIA\Gestos\integracao"
set "LIA_GESTOS_REV=47608f3d53c4382c3edc2b7b597ebcbe5e56f44f"
powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command ^
 "$ErrorActionPreference='Stop'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $dir=$env:LIA_GESTOS_DIR; New-Item -ItemType Directory -Path $dir -Force | Out-Null; $base='https://raw.githubusercontent.com/EuclidesDuarte-DEV/lia-ai/'+$env:LIA_GESTOS_REV+'/desktop/gestos/'; $files=@('Iniciar-LIA-Gestos.cmd','bootstrap.py','wheels.json','gestures.py','lia_gestos.py'); foreach($name in $files){$target=Join-Path $dir $name; $temp=$target+'.download'; Invoke-WebRequest -UseBasicParsing -Uri ($base+$name) -OutFile $temp; if((Get-Item $temp).Length -lt 100){throw 'Arquivo incompleto: '+$name}; Move-Item -Force $temp $target}; $launcher=Join-Path $dir 'Iniciar-LIA-Gestos.cmd'; $root='HKCU:\Software\Classes\lia-gestos'; New-Item -Path ($root+'\shell\open\command') -Force | Out-Null; Set-Item -Path $root -Value 'URL:LIA Gestos'; New-ItemProperty -Path $root -Name 'URL Protocol' -Value '' -PropertyType String -Force | Out-Null; Set-Item -Path ($root+'\shell\open\command') -Value ('"'+$launcher+'" --dwell-click'); Write-Host 'Integracao registrada. Agora abra a LIA e clique em Ativar gestos em todo o Windows.'"
if errorlevel 1 goto fail
echo.
echo Integracao pronta. Iniciando a LIA Gestos automaticamente...
start "" "lia-gestos://iniciar"
echo Caso o Windows solicite permissao para abrir o controlador, confirme.
timeout /t 8 >nul
exit /b 0
:fail
echo Falha ao instalar. Verifique internet e permissao do Windows.
pause
exit /b 1
