# Back to Photoshop

December 19, 2026 · PhotoCraft 0.24.6 web · Photoshop 28.1.0 for macOS

**Photoshop reopened all 26 files after a small change in PhotoCraft.** We added a blank layer named Handoff to each document so we could tell that Photoshop had received the edited copy. All 26 had that layer. The original canvas dimensions, bit depth and number of layers of each kind matched in every case.

For the 23 eight-bit files, we exported a PNG in Photoshop before the trip and again in Photoshop afterwards. All 23 pairs matched pixel for pixel over both black and white. This includes the artboard, because Photoshop applied the same crop both times. Three 32-bit documents were excluded from this visual check.

Why can the [two editors’ exports](../README.md#how-close-were-the-exports) differ if the file looks the same when it comes back? A saved document can preserve layers that its current editor draws differently. This round trip left existing artwork alone. It cannot establish what happens when you edit a mask, restyle text, move layers, or adjust a filter.

[Source PSDs](../sources.json) · [Layer records](reopen.tsv) · [Layer comparison](results.json) · [Pixel comparison](rerender.json)

## Repeat the check

First complete the import and export checks in the parent directory. Use a new copy of these scripts and keep the test documents closed between steps.

1. From the parent folder, create `handoff/out`, `handoff/adobe` and `handoff/shots`. Run `node handoff/save.mjs --photocraft /path/to/web-release $(node -p "require('./sources.json').map(row=>row.id).join(' ')")`. The browser enters a layer name, confirms creation and saves a new PSD to the output directory.
2. Run [reopen.jsx](reopen.jsx) in Photoshop to read each original and its returned copy. The script records layer types recursively and sorts them, so it cannot detect a change in layer order, name or position.
3. Run [after.jsx](after.jsx) in Photoshop to export the edited copies. As in the original export, we use PNG for the eight-bit inputs.
4. From this folder run `python3 count.py` and `python3 compare-return.py` to repeat the [structure check](count.py) and [render check](compare-return.py).
