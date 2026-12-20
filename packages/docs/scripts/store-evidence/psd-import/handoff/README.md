# Back to Photoshop

December 19, 2026 · PhotoCraft 0.24.6 web · Photoshop 28.1.0 for macOS

**Photoshop reopened all 26 files after a small change in PhotoCraft.** We added a blank layer named Handoff to each document so we could tell that Photoshop had received the edited copy. All 26 had that layer. The original canvas dimensions, bit depth and number of layers of each kind matched in every case.

For the 23 eight-bit files, we exported a PNG in Photoshop before the trip and again in Photoshop afterwards. All 23 pairs matched pixel for pixel over both black and white. This includes the artboard, because Photoshop applied the same crop both times. Three 32-bit documents were excluded from this visual check.

Why can the [two editors’ exports](../README.md#how-close-were-the-exports) differ if the file looks the same when it comes back? A saved document can preserve layers that its current editor draws differently. This round trip left existing artwork alone. It cannot establish what happens when you edit a mask, restyle text, move layers, or adjust a filter.

[Source PSDs](../sources.json) · [Layer records](reopen.tsv) · [Layer comparison](results.json) · [Pixel comparison](rerender.json)

## Repeat the check

First complete the import and export checks in the parent directory. Use a new copy of these scripts and keep the test documents closed between steps.

1. From the parent folder, run `node open.mjs --handoff --photocraft /path/to/web-release`. This creates empty `handoff/out`, `handoff/adobe` and `handoff/shots` folders or refuses to reuse their contents. Stop if a download fails. Each saved PSD should contain a new blank layer named Handoff.
2. Run [reopen.jsx](reopen.jsx) in Photoshop. It writes a fresh log to `out/reopen.tsv` and refuses to overwrite it. The script reads each layer’s name and kind. It sorts layer types, so it cannot detect a change in layer order, name or position.
3. From this folder, run `node count.ts` with Node.js 24 or newer. The [structure check](count.ts) reads only the new log, checks that each copy predates the log, and writes `out/results.json`. The tracked log and results in this folder describe the published run.
4. Run [after.jsx](after.jsx) in Photoshop to export the edited copies. As in the original export, we use PNG for the eight-bit inputs. From this folder run `python3 compare-return.py` to repeat the [render check](compare-return.py).
