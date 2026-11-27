Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

' Get current directory
currentDir = fso.GetParentFolderName(WScript.ScriptFullName)

' Check if Node.js is installed
On Error Resume Next
WshShell.Run "node -v", 0, True
If Err.Number <> 0 Then
    MsgBox "تنبيه: برنامج Node.js غير مثبت على هذا الجهاز. يرجى تثبيته أولاً لتشغيل النظام.", vbCritical, "نظام السوبر ماركت"
    WScript.Quit
End If
On Error GoTo 0

' Start Node.js server in the background without popping up a command prompt window
WshShell.CurrentDirectory = currentDir
WshShell.Run "cmd /c node server/server.js", 0, False

' Wait 2 seconds for the server to initialize
WScript.Sleep 2000

' Try opening in Chrome App Mode, fallback to Edge App Mode
chromePath = ""
edgePath = ""

If fso.FileExists("C:\Program Files\Google\Chrome\Application\chrome.exe") Then
    chromePath = "C:\Program Files\Google\Chrome\Application\chrome.exe"
ElseIf fso.FileExists("C:\Program Files (x86)\Google\Chrome\Application\chrome.exe") Then
    chromePath = "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
ElseIf fso.FileExists(WshShell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Google\Chrome\Application\chrome.exe") Then
    chromePath = WshShell.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Google\Chrome\Application\chrome.exe"
End If

If fso.FileExists("C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe") Then
    edgePath = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
ElseIf fso.FileExists("C:\Program Files\Microsoft\Edge\Application\msedge.exe") Then
    edgePath = "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
End If

If chromePath <> "" Then
    WshShell.Run """" & chromePath & """ --app=http://localhost:5000", 1, False
ElseIf edgePath <> "" Then
    WshShell.Run """" & edgePath & """ --app=http://localhost:5000", 1, False
Else
    WshShell.Run "http://localhost:5000", 1, False
End If
