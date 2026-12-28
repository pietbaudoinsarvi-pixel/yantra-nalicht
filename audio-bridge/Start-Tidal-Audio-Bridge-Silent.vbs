Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
exe = dir & "\yantra-audio-bridge.exe"
If Not fso.FileExists(exe) Then
  shell.Run "powershell -NoProfile -ExecutionPolicy Bypass -File """ & dir & "\build.ps1""", 0, True
End If
shell.Run """" & exe & """", 0, False
