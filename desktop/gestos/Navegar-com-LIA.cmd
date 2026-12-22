@echo off
setlocal
cd /d "%~dp0"
echo LIA Gestos - Modo de um dedo com acompanhamento no navegador
echo Use uma mao por vez. Aponte no centro por 1 segundo e mova para o alvo.
echo Pare sobre um link para clicar. Mova antes de fechar o circulo para cancelar.
echo F9 pausa. Esc encerra o controle. Encerre o compartilhamento na janela da LIA.
call "%~dp0Iniciar-LIA-Gestos.cmd" --finger --companion %*
exit /b %errorlevel%
