# Zen Browser sidebar source prototype

The [Zen 1.26b source](https://github.com/zen-browser/desktop/tree/a9b6d24f890de22ec0ea6b547d278431a2c02ed1) and changes to its files are available under MPL 2.0. The adjacent patch adds a compact layout toggle to the native sidebar, with a Fluent label, XUL button, command handler, preferences and spacing tokens. It reduces the minimum expanded width on macOS from 169 to 144 pixels.

Run `node mods/zen/verify-build.ts` with Node 24+, Cargo and Git. It verifies the source archive and patch, runs Zen's token and preference compilers before and after the edit, then reverses the patch and compares all four generated files byte for byte. Pass `--tarball <archive>` for an existing pinned archive or `--keep` to keep the reverted source tree.

A runnable build requires a separate Zen checkout with its patched Firefox 162 engine built first. Mozilla's stock binary lacks Zen's native interfaces. On a prepared development checkout, apply the patch, run `npm run tokens`, `npm run ffprefs`, `npm run import` and `npm run build:ui`. Restart using `python3 ./mach run --profile <disposable-profile>` from the engine directory. Reverse the patch with `git apply -R` and repeat to restore the original layout.

The Store's isolated profile settings work independently of this prototype. They leave the signed application bundle intact.
