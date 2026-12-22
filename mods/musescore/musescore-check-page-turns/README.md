# Check page turns (MuseScore Studio)

Jump to part page breaks with too little rest to turn the page.

## How it works

When enabled in Agent-Native Desktop's isolated MuseScore Studio profile:

1. Installs `Documents/MuseScore4/Plugins/agent-native-check-page-turns.qml` inside the isolated Store profile.
2. Enables `musescore://extensions/v1/agent-native-check-page-turns.qml` in `Library/Application Support/MuseScore/MuseScore4/extensions/config.json` while preserving existing user entries.
3. Adds **Plugins > Check page turns** with zero idle chrome. Opening the dialog inspects laid-out `curScore.pages` boundaries, measures trailing and leading rests across every page break (plus notes tied across a break), and jumps native selection directly to each flagged boundary without modifying the score.

## Undo

Turn **Check page turns** off in the Store to remove the QML plugin and its entry in `extensions/config.json` cleanly without touching your scores, personal plugins or other MuseScore mods.
