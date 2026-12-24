# Helio

The Store targets [Helio 3.18](https://github.com/helio-fm/helio-sequencer/tree/3.18), the GPLv3 graphical sequencer. The disk image is hosted by Helio. The expected digest comes from [Homebrew](https://formulae.brew.sh/api/cask/helio.json) and the Developer ID team from the upstream [Xcode project](https://github.com/helio-fm/helio-sequencer/blob/3.18/Projects/macOS/Helio.xcodeproj/project.pbxproj). The installer checks the digest, bundle and team, deep signature and Gatekeeper assessment. No plug-ins or sound packs are added.

## Custom scale

Enable **Custom scale** to add Studio Blues. Edit `scale.json` to change the scale. For example, `{"name":"Studio Pentatonic","intervals":[2,2,3,2,3]}` defines five steps in semitones. Use a unique short name and 2 to 12 positive integers totaling an octave. Quit and reopen from the Store to apply changes. Undo restores the previous definition.

Helio [loads scale overrides](https://github.com/helio-fm/helio-sequencer/blob/3.18/Source/Core/Configuration/Resources/ConfigurationResourceCollection.cpp) from `Documents/Helio/scales.json` with a [fallback](https://github.com/helio-fm/helio-sequencer/blob/3.18/Source/Core/Serialization/DocumentHelpers.cpp) in `Library/Helio`. The mod declines to replace either existing collection. Disabling the mod or removing Helio removes the generated file only if its contents still match. Native edits and projects stay in place.

## Arpeggio patterns

Helio 3.18 ships an [empty arpeggiator list](https://github.com/helio-fm/helio-sequencer/blob/3.18/Resources/arpeggiators.json), so the Arpeggiate menu offers only "Create arpeggiator from selection". Enable **Arpeggio patterns** to add Up, Down, Up and down, Alberti and Sparkle. Select three or more notes (a chord) in the piano roll, open Arpeggiate and pick a pattern. Press A to preview patterns. Each one uses the three lowest chord tones and their octaves, with a four-beat cycle. Use Undo to restore the original notes. Disabling the mod removes the generated file only if it still matches. A collection saved from Helio, in `Documents/Helio` or `Library/Helio`, is never replaced.

The Store launches only the managed bundle with a dedicated home and temporary directory. Helio uses JUCE home paths and [treats command-line input as a possible plug-in probe](https://github.com/helio-fm/helio-sequencer/blob/3.18/Source/Core/App.cpp), so the Store passes no arguments. Direct launches outside the Store may use the regular home. Devices, permissions and system plug-ins remain available to the native app.

## Verification

In the Desktop repository, run `node --test --test-name-pattern=helio apps/desktop/scripts/verify-music.ts` on an Apple silicon Mac. The [shared verifier](https://github.com/BuilderIO/agent-native-desktop/blob/main/apps/desktop/scripts/verify-music.ts) checks the actual installer and synthetic project preservation without launching Helio. Public metadata alone cannot prove the signed artifact or macOS home redirection. Keep the listing gated until both are verified in a disposable environment. Normal GUI startup can initialize audio and MIDI devices.
