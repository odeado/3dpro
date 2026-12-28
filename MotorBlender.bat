@echo off
setlocal
title Motor de render de 3DPro
rem Abre Blender sin ventana para que calcule el Render de 3DPro.
rem Doble clic la primera vez. Desde ahi 3DPro lo abre solo.
rem Para quitar eso:  reg delete HKCU\Software\Classes\motor3dpro /f

set "BASE=%ProgramFiles%\Blender Foundation"
set "BL="
for /f "delims=" %%V in ('dir /b /ad /on "%BASE%\Blender *" 2^>nul') do if exist "%BASE%\%%V\blender.exe" set "BL=%BASE%\%%V\blender.exe"
if not defined BL goto :falta

reg add "HKCU\Software\Classes\motor3dpro" /ve /d "URL:Motor de render de 3DPro" /f >nul
reg add "HKCU\Software\Classes\motor3dpro" /v "URL Protocol" /d "" /f >nul
reg add "HKCU\Software\Classes\motor3dpro\shell\open\command" /ve /d "cmd.exe /c \"\"%~f0\" solo\"" /f >nul

start "Motor de render de 3DPro" /min "%BL%" --background --factory-startup --python "%~dp0blender\motor.py"
if "%~1"=="solo" exit /b 0
echo.
echo   Listo: el motor se esta abriendo en una ventana minimizada.
echo   Vuelve a 3DPro, elige Blender en la ventana del Render y espera.
echo.
timeout /t 8 >nul
exit /b 0

:falta
echo.
echo   No encontre Blender en "%BASE%".
echo   Instalalo desde blender.org y vuelve a abrir este archivo.
echo.
pause
exit /b 1
