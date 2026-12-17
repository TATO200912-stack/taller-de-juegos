@echo off
title Taller de juegos - no cierres esta ventana
cd /d "%~dp0"
echo Taller en este PC:   http://localhost:8765
echo Taller en el movil:   http://192.168.1.76:8765  (misma Wi-Fi de casa)
echo.
start "" http://localhost:8765
node servidor.js
pause
