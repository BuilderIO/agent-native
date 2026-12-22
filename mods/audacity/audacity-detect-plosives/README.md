# Detect plosives (Audacity)

Label the pops and thumps in a voice recording so you can fix each one.

## How it works

When enabled in Agent-Native Desktop's isolated Audacity profile:

1. Installs `Library/Application Support/Audacity/Audacity4/Plug-Ins/agent-native-detect-plosives.ny` inside the private Store profile.
2. Adds **Analyze > Nyquist > Agent Native > Detect plosives**. It compares energy in the 20–70 Hz band with the voice above 150 Hz and labels likely pops. Review the results, since rumble and low voices can also trigger the detector. Your audio is never changed.

## Undo

Undo in Audacity removes the new label track. Turn **Detect plosives** off in the Store to remove the unmodified plug-in. Existing and edited files stay in place.
