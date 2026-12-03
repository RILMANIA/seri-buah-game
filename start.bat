@echo off
cd /d "%~dp0"
title Seri Buah Game - pemeriksaan

rem --- 1. Cari Node.js (di PATH, lalu di lokasi pemasangan umum) ---
where node >nul 2>nul
if not errorlevel 1 goto nodeok
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%" & goto nodeok
if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "PATH=%ProgramFiles(x86)%\nodejs;%PATH%" & goto nodeok
if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "PATH=%LOCALAPPDATA%\Programs\nodejs;%PATH%" & goto nodeok
if exist "%APPDATA%\nvm\current\node.exe" set "PATH=%APPDATA%\nvm\current;%PATH%" & goto nodeok
for %%D in (C D E F G H) do for %%P in ("\nodejs" "\Program Files\nodejs") do if exist "%%D:%%~P\node.exe" set "NODEDIR=%%D:%%~P"
if defined NODEDIR set "PATH=%NODEDIR%;%PATH%" & goto nodeok

echo.
echo  Node.js tidak ditemukan di laptop ini.
echo  Pasang dulu dari https://nodejs.org  (pilih yang LTS),
echo  lalu TUTUP jendela ini dan klik dua kali start.bat lagi.
echo.
pause
exit /b

:nodeok
rem --- 2. Komponen (express) ---
if exist node_modules\express goto modok
echo Komponen belum ada. Mencoba memasang, tunggu sebentar...
call npm install
if exist node_modules\express goto modok
echo.
echo  GAGAL memasang komponen. Salin folder node_modules dari folder
echo  Seri Buah atau Cerita Keluargaku ke dalam folder ini,
echo  lalu klik dua kali start.bat lagi.
echo.
pause
exit /b

:modok
rem --- 3. Jalankan server langsung dengan node (tanpa npm) ---
echo Menjalankan server Seri Buah - Game...
start "Seri Buah Game Server" cmd /k node server.js
timeout /t 3 /nobreak >nul
start http://localhost:3010
