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
