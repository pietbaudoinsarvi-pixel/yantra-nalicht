@echo off
title Yantra Nalicht · Tidal & Windows Audio Bridge
set "DIR=%~dp0"
if not exist "%DIR%yantra-audio-bridge.exe" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%DIR%build.ps1"
)
echo Starting Yantra Nalicht Audio Bridge on ws://127.0.0.1:4791 ...
echo Leave this window open while listening to Tidal, Spotify, or any Windows audio.
echo.
"%DIR%yantra-audio-bridge.exe"
pause
