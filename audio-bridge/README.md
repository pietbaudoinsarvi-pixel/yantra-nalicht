# Yantra Nalicht Tidal & Windows Audio Bridge

Native zero-dependency Windows WASAPI Loopback audio server for Yantra Nalicht.
Runs locally on `ws://127.0.0.1:4791` (loopback only, never exposed outside your PC).

## Why use this bridge

- Captures Tidal Desktop, Spotify, Ableton, or any Windows audio automatically without browser screen-share dialogs.
- Automatically follows active Windows audio interfaces, including multi-device USB mixers such as ZOOM L-12 Audio, Realtek speakers, HDMI monitors, and headphones.
- Streams uncompressed 60fps 2048-point FFT spectrum and RMS frames directly into Yantra Nalicht, locally or on `yantra-nalicht.vercel.app`.
- Detects Tidal Exclusive Mode and reports clearly if an exclusive hardware lock is blocking Windows loopback.

## How to run

- Double-click `Start-Tidal-Audio-Bridge.cmd` to start with a status window, or `Start-Tidal-Audio-Bridge-Silent.vbs` to run quietly in the background.
- If Tidal is playing but the bridge reports silence, open Tidal Settings -> Streaming -> Sound output and turn Exclusive Mode off.
- To rebuild `yantra-audio-bridge.exe` from `YantraAudioBridge.cs`, run `powershell -NoProfile -ExecutionPolicy Bypass -File build.ps1`.
