# Find parallels (MuseScore Studio)

Analyze two selected monophonic parts at shared note attacks for parallel 5ths and octaves and step through suspect pairs using native selection without writing colors into the score.

## How it works

When enabled in Agent-Native Desktop's isolated MuseScore Studio profile:

1. Installs `Documents/MuseScore4/Plugins/agent-native-find-parallels.qml` inside the isolated Store profile.
2. Enables `musescore://extensions/v1/agent-native-find-parallels.qml` in `Library/Application Support/MuseScore/MuseScore4/extensions/config.json` while preserving existing user entries.
3. Adds **Plugins > Find parallels** with zero idle chrome. Opening the dialog inspects shared note attacks across the two selected parts (or the first two staves when nothing is selected), lists every parallel 5th, octave and unison, and steps through suspect note pairs with native selection alone.

## Undo

Turn **Find parallels** off in the Store to remove the QML plugin and its entry in `extensions/config.json` cleanly without touching your scores, personal plugins or other MuseScore mods.
