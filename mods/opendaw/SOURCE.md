# openDAW Studio for Desktop

This unofficial edition builds [openDAW Studio 0.5.2](https://github.com/andremichelle/openDAW/tree/8984bf5adf302d12e2da3a00200fc24e086d946e) from source on the user's computer. The upstream project and the changes here use [AGPL-3.0-or-later](LICENSE). The upstream Matchering build also includes GPL-3.0 code. The Store package contains the changes and artwork. It does not distribute compiled Studio binaries.

Desktop applies [the local changes](001-local.patch), installs the pinned npm workspace dependencies with lifecycle scripts disabled and runs the upstream Turbo build for `@opendaw/app-studio`. The build uses Node 23 or newer, npm 11 and nightly Rust with rust-src and the wasm32-unknown-unknown target. On Mac, Desktop reuses compatible local tools, including an existing rustup nightly. After setup is authorized, it downloads missing tools into its private profile and verifies them against pinned checksums. A private Zig linker handles native Rust build scripts on Macs without Apple’s command line tools. It keeps the upstream AudioWorklet, WASM engine, device modules and mastering build. Vite uses the root path. Desktop drops server configuration, precompressed copies and source maps.

Studio runs at a private local origin. It stores projects and imported assets in the Desktop profile. Export a bundle (.odb) to keep a portable copy. The hosted site's storage is separate. Microphone, camera, hardware MIDI, remote samples, cloud services and external navigation are blocked. Use local audio files and software instruments. Some upstream menus still reference online services.

[Select alternates](opendaw-select-alternates/README.md) adds a submenu to the Piano Roll note and Edit menus. It uses the existing note selection.

## Verification

The Desktop Electron verifier accepts an active edition with its asset verifier. It opens a disposable Studio profile twice, checks that a file survives in private browser storage, chooses New Project and waits for the project's AudioWorklet to report ready at 48 kHz. It does not request microphone access or start recording.
