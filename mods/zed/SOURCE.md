# Zed source

My Editor, which the `zed-test-screenshot` mod builds on your Mac, is an unofficial build of the open-source
[Zed](https://github.com/zed-industries/zed) editor. It is not made, endorsed or supported by Zed Industries. "Zed" is
the name of that project and is used here only to say which program the mods are for.

Zed's editor is licensed under the GNU General Public License version 3 or later (the `LICENSE` file in this folder).
`zed-test-screenshot/changes.patch` is licensed the same way, as a modified version of Zed, even though the rest of
this repository and the `@agent-native/mod` and `an-mod` packages use the MIT License.

- Upstream app: https://github.com/zed-industries/zed
- Pinned revision: `3b41dc26161f439597e42a189131869c46775d8c` (1.33.0).
- Changes: `zed-test-screenshot/changes.patch` and the build changes below.

Agent-Native does not ship a Zed binary. The CLI fetches the pinned revision, checks the patch against a recorded
sha256, applies it, builds on your Mac and keeps the editable source on your disk. Everything needed to rebuild what
runs is this folder, the pinned upstream revision and the public `packages/mods` source. This repository and its issue
tracker are the contact for a source request.

## What the build changes besides the mod

These changes are made only in the copy that is built:

- The name, bundle ID, data folder, menus and Welcome page say My Editor, and Zed's logo is replaced.
- Sign-ins are saved in a plain file in its own data folder, never in the macOS keychain, so it can't read or replace
  the sign-in of a Zed you already have.
- The first settings file turns off usage data and crash reports.
