# DM Soundboard v0.2.2

Windows: extract the ZIP archive, install Python 3 if necessary, and run Run_Windows.bat. If the browser opens before the server is ready, refresh the page. Alternatively, run `python -m http.server 8765 --bind 127.0.0.1` in the project directory and open http://localhost:8765/. Do not open index.html directly.

Settings: set independent global fade-out and fade-in durations (0–10000 ms, default 600 ms each; 0 disables the corresponding fade). Values are saved automatically in local storage. Create a scene, assign a name, import one or more audio files, and choose the playback order and repeat settings. The library allows previously imported files to be reused. Changes are saved automatically. Opening Settings stops playback. Imported files remain in the library even when they are removed from a scene.

Session: click a scene to start, pause or resume it. Switching scenes saves the previous playlist position and fades between scenes (configurable durations, sequentially). Stop resets all scenes; the next selection starts a fresh playlist. Paused positions are retained only during the current app session. Pause and skip target the selected scene; volume is global.

PWA: use the app installation menu in Edge or Chrome. After the initial load and service worker registration, the app can work offline. On Android, the same files must be served from a trusted HTTPS origin (localhost on the PC is not localhost on the tablet). Install the app from the browser and import audio files separately on the tablet. No APK is included. Supported audio formats depend on the browser.

Data: IndexedDB stores local copies of audio files and settings for each origin and browser profile. Do not change the port or hostname if you want to retain access to your data. Clearing site data may delete it; keep the original audio files. This version does not provide backups or permanent deletion from the library. Background playback on Android is not guaranteed.
