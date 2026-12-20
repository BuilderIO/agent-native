# Mixxx

The Store uses the official [Mixxx 2.5.6 Apple silicon disk image](https://downloads.mixxx.org/releases/2.5.6/) and its published [SHA-256 checksum](https://downloads.mixxx.org/releases/2.5.6/mixxx-2.5.6-macosarm.dmg.sha256sum). [source.json](source.json) records the pinned source revision, size and expected Developer ID from Installomator. See the upstream [GPLv2 or later license and component notices](https://github.com/mixxxdj/mixxx/blob/3ebac449e7e5fe2a0186596657696e87ce8b0e56/LICENSE). The installer preserves quarantine and requires a matching digest, exact app identity and version, a valid deep signature and Gatekeeper acceptance. It leaves the signed mixer unchanged.

## Using the Store copy

- **Classic meters** selects the [legacy VU meter renderer](https://github.com/mixxxdj/mixxx/blob/2.5.6/src/util/cmdlineargs.cpp).
- **Larger controls** uses [Mixxx’s process-local Qt scale override](https://github.com/mixxxdj/mixxx/blob/2.5.6/src/main.cpp). Edit `scale.json` to choose 110, 125 or 150 percent. Undo restores the previous number.

Both start off. Quit and reopen from the Store to apply or reverse a change. Disabling either option restores the app’s usual behavior. The explicit `--settings-path` keeps the database and mappings under `profile/settings` and skips the macOS settings migration. Put tracks in the Store profile’s Music folder. The launcher supplies no tracks, Auto DJ command, controller mapping or recording request. Removal keeps the library database, tracks, mappings, settings and chosen scale.

The macOS sandbox limits user file access to the private home, limits executable mappings to system libraries and the verified bundle, and blocks the Audio Component Registrar, shared user preferences and outbound IP connections. External libraries, third-party plug-ins and network broadcasting are unavailable. macOS permission decisions can still be shared by bundle ID. Launching the bundle from Finder would omit the Store’s restrictions.

## Verification

In the Desktop repository, After runtime work is authorized, run `node scripts/verify-audio.ts mixxx` on Apple silicon. The [shared verifier](https://github.com/BuilderIO/agent-native-desktop/blob/main/scripts/verify-audio.ts) probes the sandbox with synthetic files and verifies a temporary Store install, executable metadata, architecture, launch options and library retention without opening Mixxx. Graphical startup, library isolation and device behavior require separate checks before enabling the Store entry.
