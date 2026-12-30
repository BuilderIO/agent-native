# Tame sibilance (Audacity)

Soften harsh S and SH sounds in a voice recording.

## How it works

When enabled in Agent-Native Desktop's isolated Audacity profile:

1. Installs `Library/Application Support/Audacity/Audacity4/Plug-Ins/agent-native-tame-sibilance.ny` inside the private Store profile.
2. Adds **Effect > Nyquist > Agent Native > Tame sibilance** with an Apply action. It splits the voice at a crossover (default 5500 Hz) with matched Linkwitz-Riley filters and turns down only the upper band when it passes the threshold. Set reduction to zero to bypass processing.

## Undo

Undo in Audacity restores the original audio. Turn **Tame sibilance** off in the Store to remove the unmodified plug-in. Existing and edited files stay in place.
