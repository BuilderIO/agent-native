# Audacity

The Store uses the upstream [Audacity 4.0.2 Apple silicon release](https://github.com/audacity/audacity/releases/tag/Audacity-4.0.2) for macOS 13 or newer. [Source and licensing](https://github.com/audacity/audacity/blob/7472497768314bcd4c641ef6dc91e366d92b2fcc/LICENSE.txt) cover GPLv3 and component notices. [source.json](source.json) records the source revision, GitHub release checksum, size and expected Developer ID from Installomator. The installer preserves quarantine and requires a matching digest, exact app identity and version, a valid deep signature and Gatekeeper acceptance. It leaves the signed editor unchanged.

## Using the Store copy

The launcher [disables forwarding to a personal instance](https://github.com/audacity/audacity/blob/Audacity-4.0.2/src/app/main.cpp), routes crash dumps to private temporary storage, and supplies no file or upload URL. The macOS sandbox limits user file access to the private home, limits executable mappings to system libraries and the verified bundle, and blocks the Audio Component Registrar, shared user preferences and outbound IP connections. External plug-ins, files outside the profile and cloud features are unavailable. Native preferences that rely on shared macOS defaults may reset. macOS permission decisions can still be shared by bundle ID. Launching the bundle from Finder would omit the Store’s restrictions.

## Mods

Two optional Nyquist plug-ins can be toggled from the Store. Each is one `agent-native-*.ny` file in the profile's `Plug-Ins` folder, read as data by Audacity, so the sandbox is unchanged:

- **Detect plosives** (`Analyze > Nyquist > Agent-Native`): labels low-frequency pops without changing audio.
- **Tame sibilance** (`Effect > Nyquist > Agent-Native`): reduces harsh S sounds above a chosen crossover.

Turning a mod off removes its file only if it still matches what the Store installed. The Store leaves existing and edited plug-ins in place. Audacity keeps a stale "Missing" record for it in its own plug-in list until the next scan. Plug-in names and controls appear in English inside Audacity. The isolated build may have no audio device for Preview. Check the applied result and use Undo to revert it.

## Verification

In the Desktop repository, run `node apps/desktop/scripts/verify-audio.ts audacity` on Apple silicon. The verifier checks the sandbox with a local shell in a disposable fixture, then installs the pinned release into a temporary directory, checks its identity and architecture, checks the launch settings and confirms removal retains work. It never starts Audacity. Graphical startup, plug-in discovery, preference persistence and audio behavior require separate checks before enabling the Store entry.
