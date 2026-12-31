@echo off
cd /d "%~dp0servidor"
node.exe salas.cjs
echo.
echo Servidor detenido.
pause
