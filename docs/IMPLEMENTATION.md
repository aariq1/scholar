# Scholar architecture and release guide

## Application structure

Electron’s main process owns the window, native file dialogs, file access and workspace persistence. The preload script exposes a narrow bridge to the sandboxed renderer. The renderer uses local modules, styles, icons and PDF.js assets.

The workspace store validates versioned data and serialises changes. It writes an atomic primary file and keeps a last-good backup. Subjects and homework retain stable IDs through renames. The resource browser reads connected directories in place. Permissions depend on the operating system. Reconnect a folder if its path or permissions change.

## Workspace storage and migration

Scholar stores `workspace.json` and `workspace.previous.json` under the OS application-data directory, in the `org.scholarapp.scholar` profile. On supported systems that is under `~/Library/Application Support` on macOS and `%APPDATA%` on Windows.

To move a workspace from an earlier Electron package, quit both apps. Back up the earlier profile and copy its workspace JSON files into the official profile before starting Scholar. If Scholar already has a workspace there, keep both profiles and review them before replacing any files. This procedure applies to Electron workspace files. Configuration export is available when sharing workspace structure and appearance preferences.

**Settings → Developer Options → Reset App to Initial Setup** erases Scholar’s local workspace after confirmation and reopens onboarding. Connected documents and external configuration exports stay in place.

## Distribution

`npm run package` builds for the host’s platform and architecture. The supported packaging targets are `darwin` and `win32`, with `arm64` and `x64` options. Packages use the Scholar product name, 1.2.0 application version, original icons and third-party notices.

The packaging script creates a locally ad-hoc-signed macOS bundle and a portable Windows package. Run the desktop and package tests on the OS and architecture being released. For public macOS binary distribution, arrange Developer ID signing and notarisation. Windows release signing and native Windows runtime validation are separate release checks. Use platform-verified packages when publishing release downloads.
