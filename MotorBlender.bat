@echo off
setlocal
title Motor de render de 3DPro
rem Deja junto al reloj el icono de 3DPro: abre Blender sin ventana y muestra los renders hechos.
rem Doble clic la primera vez, o para ponerlo al dia. Desde ahi 3DPro lo abre solo.
rem Para quitarlo:  reg delete HKCU\Software\Classes\motor3dpro /f   y borrar %LOCALAPPDATA%\3DPro

set "ROOT=%~dp0"
set "ROOT=%ROOT:~0,-1%"
set "HOME3D=%LOCALAPPDATA%\3DPro"
set "EXE=%HOME3D%\Motor3DPro.exe"
set "BASE=%ProgramFiles%\Blender Foundation"
set "BL="
for /f "delims=" %%V in ('dir /b /ad /on "%BASE%\Blender *" 2^>nul') do if exist "%BASE%\%%V\blender.exe" set "BL=%BASE%\%%V\blender.exe"
if not defined BL goto :falta
if "%~1"=="solo" goto :ventana

echo.
echo   Preparando el icono de 3DPro...
rem se arma aqui mismo con lo que ya trae Windows, no se baja nada
set "CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" set "CSC=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
if not exist "%CSC%" goto :ventana
if not exist "%HOME3D%" mkdir "%HOME3D%"
if exist "%EXE%" start "" /wait "%EXE%" cerrar
"%CSC%" /nologo /codepage:65001 /optimize /target:winexe /win32icon:"%ROOT%\blender\icono.ico" /r:System.Web.Extensions.dll /out:"%EXE%" "%ROOT%\blender\Bandeja.cs" > "%HOME3D%\armado.txt" 2>&1
if errorlevel 1 goto :ventana
start "" /wait "%EXE%" prueba
if errorlevel 1 goto :ventana

reg add "HKCU\Software\Classes\motor3dpro" /ve /d "URL:Motor de render de 3DPro" /f >nul
reg add "HKCU\Software\Classes\motor3dpro" /v "URL Protocol" /d "" /f >nul
reg add "HKCU\Software\Classes\motor3dpro\shell\open\command" /ve /d "\"%EXE%\" solo \"%ROOT%\"" /f >nul
start "" "%EXE%" "%ROOT%"
exit /b 0

:ventana
rem si Windows no deja armar el icono, queda como antes: una ventana minimizada
reg add "HKCU\Software\Classes\motor3dpro" /ve /d "URL:Motor de render de 3DPro" /f >nul
reg add "HKCU\Software\Classes\motor3dpro" /v "URL Protocol" /d "" /f >nul
reg add "HKCU\Software\Classes\motor3dpro\shell\open\command" /ve /d "cmd.exe /c \"\"%~f0\" solo\"" /f >nul
start "Motor de render de 3DPro" /min "%BL%" --background --factory-startup --python "%ROOT%\blender\motor.py"
if "%~1"=="solo" exit /b 0
echo.
echo   No pude armar el icono junto al reloj, asi que el motor queda
echo   en una ventana minimizada, igual que antes. Funciona lo mismo.
echo   Mandale a Claude este archivo: %HOME3D%\armado.txt
echo.
pause
exit /b 0

:falta
echo.
echo   No encontre Blender en "%BASE%".
echo   Instalalo desde blender.org y vuelve a abrir este archivo.
echo.
pause
exit /b 1
