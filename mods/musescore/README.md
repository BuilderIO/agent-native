# MuseScore Studio

The Store targets the standalone [MuseScore Studio 4.7.8 release](https://github.com/musescore/MuseScore/releases/tag/v4.7.8) and its [GPLv3 source](https://github.com/musescore/MuseScore/tree/f40e076428f6d549a05bb20cba7ac155c449a057). It downloads only the upstream disk image. The integration supplies no sounds, plug-ins, scores or MuseHub installer. The Store checks the download digest, bundle and Developer ID, deep signature and Gatekeeper assessment. [Installomator](https://github.com/Installomator/Installomator/blob/main/fragments/labels/musescore.sh) provides the expected team ID.

## Mods

Two optional, independent QML plug-ins can be toggled from the Store inside the isolated MuseScore Studio profile (`Documents/MuseScore4/Plugins/` and `Library/Application Support/MuseScore/MuseScore4/extensions/config.json`):

- **Find parallels** (`Plugins > Find parallels`): analyzes two selected monophonic parts at shared note attacks for parallel 5ths, octaves and unisons and steps through suspect pairs using native selection without writing colors into the score.
- **Check page turns** (`Plugins > Check page turns`): inspects laid-out page boundaries and jumps native selection to page breaks with too little trailing and leading rest (or notes tied across the break).

Disabling either mod removes its managed QML file and `extensions/config.json` entry cleanly while leaving scores, recovery data and personal plug-ins untouched.

## Startup

The editable file is `startup.json`. Use `{}` for the app default, `{"session":"start-empty"}` for Home or `{"session":"start-with-new"}` for the wizard. Quit and reopen from the Store after changing it. Undo restores that file alone.

The Store launches its own bundle with a dedicated home and temporary directory. It never adopts a copy in Applications. The [macOS build](https://github.com/musescore/MuseScore/blob/v4.7.8/src/framework/global/settings.cpp) uses native Qt settings. There is no profile switch. Direct launches outside the Store may use the regular home. The app can still access macOS permissions, devices and system plug-ins. Removing the app preserves the profile, including scores and recovery data.

## Verification

In the Desktop repository, run `node --test apps/desktop/scripts/verify-music.ts` from the repo root on an Apple silicon Mac. The shared verifier downloads and checks both installers in temporary roots. It verifies arm64, the signed bundles, startup settings, Helio’s scale mod and app removal, and preservation of synthetic music files. It refuses to spawn either app. The release pins come from metadata. Before enabling the listing, separately confirm the actual artifact and native profile behavior in a disposable environment. Normal GUI startup can scan audio plug-ins or initialize devices.
