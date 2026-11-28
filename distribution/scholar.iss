#define Version "1.2.0"

[Setup]
AppId=org.scholarapp.scholar
AppName=Scholar
AppVersion={#Version}
DefaultDirName={localappdata}\Programs\Scholar
DefaultGroupName=Scholar
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
OutputDir=..\installers
OutputBaseFilename=Scholar-1.2.0-Windows-x64-Setup
SetupIconFile=..\assets\scholar.ico
UninstallDisplayIcon={app}\Scholar.exe
WizardStyle=modern

[Files]
Source: "..\dist\Scholar-win32-x64\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion

[Icons]
Name: "{group}\Scholar"; Filename: "{app}\Scholar.exe"

[Run]
Filename: "{app}\Scholar.exe"; Description: "Launch Scholar"; Flags: nowait postinstall skipifsilent
