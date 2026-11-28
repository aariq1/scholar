# Third-party notices

Release packages include a `licenses/` directory alongside the app. This contains Scholar’s MIT licence, the redistribution notices and the source archives listed below. Paths in the table below are also available inside the app archive, except where noted.

| Component | Licence and packaged notices |
| --- | --- |
| Electron | MIT. See `licenses/Electron-LICENSE`. |
| Chromium and other Electron runtime components | See `licenses/Electron-LICENSES.chromium.html` for their respective notices. |
| PDF.js | Apache License 2.0. See `vendor/pdfjs/LICENSE`. |
| PDF.js CMaps, fonts, ICC profiles and WebAssembly components | See the licence files within `vendor/pdfjs/cmaps`, `standard_fonts`, `iccs` and `wasm`. They include the upstream notices for the bundled data and libraries. |

## Liberation Sans source

PDF.js 6.5.438 includes Liberation Sans 1.07.4 in four files: `LiberationSans-Regular.ttf`, `LiberationSans-Bold.ttf`, `LiberationSans-Italic.ttf`, and `LiberationSans-BoldItalic.ttf`. Copyright © 2007–2011 Red Hat, Inc. The GNU General Public License v2 with the Liberation font exception is included in `licenses/pdfjs/standard_fonts/LICENSE_LIBERATION`. The companion `PDFJS_STANDARD_FONTS.md` preserves Mozilla’s provenance and attribution for the Liberation and Foxit font files.

`licenses/liberation-fonts-1.07.4.tar.gz` contains the complete upstream release source, including the editable `.sfd` files, licence and FontForge build scripts. Extract the archive and run `make` with FontForge as described in its README. The source was obtained from [Debian’s original source archive](https://deb.debian.org/debian/pool/main/f/fonts-liberation/fonts-liberation_1.07.4.orig.tar.gz). The shipped TTFs match [Mozilla’s pinned PDF.js revision](https://github.com/mozilla/pdf.js/tree/0a4153349dc473ba950fc17941c5ca7eda43c1de/external/standard_fonts).

## FFmpeg source

The Electron 45.5.0 runtime ships FFmpeg as a shared library (`libffmpeg.dylib` on macOS, `ffmpeg.dll` on Windows). FFmpeg copyright and licensing information is in the Chromium notices. `licenses/LICENSE_FFMPEG` contains LGPL 2.1. `licenses/chromium-ffmpeg-9db86ce.tar.gz` contains the [source revision pinned by Chromium 156.0.8078.109](https://chromium.googlesource.com/chromium/third_party/ffmpeg/+/9db86ce5b5b454dfc96c435f9f0723012980c37f), including its build files and configurations. `licenses/electron-ffmpeg-build-45.5.0.tar.gz` contains the matching Electron dependency pins, build arguments, patches and patch order.

Scholar’s 28 November 2026 source-archive changes replace local account labels in generated configuration comments, a CD+G source comment and an MXF test reference. The MXF test normalises the corresponding output field before comparison.

To build a replacement, use [Electron’s build instructions](https://www.electronjs.org/docs/latest/development/build-instructions-gn) with [Electron v45.5.0](https://github.com/electron/electron/tree/v45.5.0). Its source sync applies the included patches. Build the `ffmpeg` target in the matching Chromium checkout for your platform. To use a compatible modified build, replace the shared library in your copy of Scholar. On macOS, re-sign the modified app locally if required by the system. You may modify Scholar for your own use and reverse engineer it to debug modifications to the LGPL library.

Electron Packager and Playwright are build and test dependencies. The [lockfile](package-lock.json) records their resolved versions. The Scholar artwork is project-specific and is separate from the third-party components listed above.
