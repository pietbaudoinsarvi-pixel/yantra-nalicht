$ErrorActionPreference = "Stop"
$csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$src = Join-Path $PSScriptRoot "YantraAudioBridge.cs"
$out = Join-Path $PSScriptRoot "yantra-audio-bridge.exe"
& $csc /nologo /optimize+ /platform:x64 /target:exe /out:$out $src
if ($LASTEXITCODE -ne 0) { throw "Compilation failed with exit code $LASTEXITCODE" }
Get-Item $out | Select-Object Name, Length, LastWriteTime
