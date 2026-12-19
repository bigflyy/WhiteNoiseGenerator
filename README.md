# Noise Shield

Offline noise generator that masks speech and phone videos. Three modes: Speech blocker,
Speech-shaped, Videos. Optional 8-band equalizer under "Tune".

## Run / install on Windows
1. Double-click `launch.cmd` (opens http://localhost:8765 in your browser).
2. In Chrome or Edge click the install icon in the address bar (or menu > Install).
3. After that, launch "Noise Shield" from the Start menu. It works offline; the launcher is only needed once.

## Start automatically
Press Win+R, type `shell:startup`, and put a shortcut to the installed app there
(Edge/Chrome: menu > Apps > Manage apps, or right-click the Start menu entry > Open file location).

## Tests
`node --test "tests/*.test.js"` for logic. Open `tests/spectrum.html` through the launcher for the audio check
(`window.__result.failed` must be empty).

## Desktop app
The same page in its own window (Tauri 2, `desktop/`), for Windows and Linux. Download from the GitHub release:

- `WhiteNoiseGenerator-<version>-windows-x64.zip`: unzip and run `WhiteNoiseGenerator.exe` (Windows 10 or 11,
  which already have the WebView2 runtime; no install, no Visual C++ runtime needed).
- `WhiteNoiseGenerator-<version>-x86_64.AppImage`: make it executable and run it (x86_64 Linux with glibc 2.35
  or newer, Ubuntu 22.04 and later; no libfuse2 needed).

Build both with Docker: `sh desktop/build.sh [linux|windows|both]`; the files land in `desktop/dist/` with a
`SHA256SUMS`. The script copies the web app's files unchanged into `desktop/web/` (the Linux build adds
`desktop/linux.css` to its copy of `style.css`: WebKitGTK draws the EQ sliders upright only with it) and builds in WARP's build images
(`zapp-build:linux`, `zapp-build:windows`); see the comment at the top of `desktop/build.sh`. The version is in
`desktop/src-tauri/tauri.conf.json`. Inside the app the service worker is off (the page is already local).

## Licence
MIT, see `LICENSE`.
