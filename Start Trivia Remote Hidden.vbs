Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(WScript.ScriptFullName)
command = "cmd /c cd /d """ & root & """ && scripts\windows-start.cmd hidden"
shell.Run command, 0, False
