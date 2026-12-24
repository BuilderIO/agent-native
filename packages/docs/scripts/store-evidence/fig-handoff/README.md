# Editing a Figma file and reopening the copy

December 20, 2026 · Apple M4 Max · [Results and build fingerprints](results.json)

We changed one subtitle on the [Preline design system cover](https://github.com/open-pencil/open-pencil/blob/1d868a7880d009da54b5729e417491c8d0178900/tests/fixtures/gold-preview.fig). FigCraft and OpenPencil both saved an editable subtitle. The copy exported to `.fig` by FigCraft lost the calendar dates, the upload controls and other content in **both** readers. The OpenPencil copy kept the other text and the counts of each node type in both readers.

## Web editors

Each reader opened the original and both edited copies in fresh sessions. The last two columns compare the reopened copy with the original in the **same reader**. FigCraft counts the page tree exposed by document inspection. OpenPencil counts its full graph, including component definitions. The totals use different scopes.

| .fig writer | Reader     | Subtitle editable again | Text layers | Component instances |
| ----------- | ---------- | ----------------------- | ----------: | ------------------: |
| FigCraft    | FigCraft   | Yes                     |     178 → 8 |             256 → 0 |
| FigCraft    | OpenPencil | Yes                     |    417 → 22 |             614 → 0 |
| OpenPencil  | FigCraft   | Yes                     |   178 → 178 |           256 → 256 |
| OpenPencil  | OpenPencil | Yes                     |   417 → 417 |           614 → 614 |

**Controls.** FigCraft's open command reported 2,334 layers and three images for the source. Exporting the untouched design to `.fig` and reopening it returned 57 layers and zero images. An independent repeat after the subtitle change gave the same result. Saving the edited file in FigCraft's own `.figcraft` format kept 2,334 layers, three images and the text. The experimental `.fig` exporter warned that it wrote some instances as frames because it could not find their components.

### Repeating the edit

1. Verify the 550,091-byte file against `open-pencil-gold-preview` in the [fixture manifest](../fig-files/manifest.json). Use the stock FigCraft 0.20.0 web build from the [import test](../fig-import/README.md) and the [OpenPencil web editor](https://app.openpencil.dev/) reporting 0.18.0. We used isolated offline Chromium contexts at 1440 × 970, scale 1, with the web assets cached locally and external requests blocked. Hosted assets can change. Check the build hashes in the results.
2. Open the source using FigCraft's `file.open` or OpenPencil's `openFile`. Locate the unique text layer matching the first string in `web.edits`. Change it to the second string using FigCraft's `text.set` or OpenPencil's editor store `updateNode` and `requestRender`. Check that exactly one text value changed and that the original 1270 × 760 frame is present.
3. Save the bytes from FigCraft's `file.export` with format `fig` or OpenPencil's `saveFigFileCopy` callback. Verify each ZIP contains `canvas.fig`. Reopen the same bytes separately in each app. Compare the sorted list of all other text values, including duplicates, and count nodes by type using FigCraft's `document.inspect` at depth 64 or OpenPencil's `graph.getAllNodes()`.
4. Confirm the edited subtitle is still Inter 18, weight 500. Change it to the third string, verify the same node changed and save a second copy. Inspect the canvas before and after each edit. For the controls, repeat the FigCraft export without an edit and with an edit, then repeat with an edit using `file.saveAs` with `data: true` for the native file.

This is one cover design, one trial per handoff. The edits used application commands. We did not test keyboard interaction, Figma itself or desktop speed. Matching counts alone cannot establish layout fidelity or component behavior.

## Separate FigCraft CLI conversion check

The [0.21.0 macOS CLI](https://github.com/storytold/figcraft/releases/tag/v0.21.0) reopened every default conversion of the [25 public files](../fig-files/manifest.json), including two empty documents. Its structural counts matched the imported source on **22/25** `.fig` conversions and **25/25** `.figcraft` conversions. Strict `.fig` conversion refused exactly the three mismatches. These were unedited conversions, separate from the web test and the [preview comparison](../fig-files/README.md).

| Design          | CLI layer count before and after .fig conversion |
| --------------- | -----------------------------------------------: |
| Design system   |                                       2,336 → 58 |
| Slot components |                                          98 → 80 |
| Shield          |                                         389 → 49 |

The CLI counts page nodes too. In the JSON, `a` is the CLI's inventory on import and `b` is its inventory after reopening the copy. The three exceptions include every changed count. This check only detects changes the same reader can see.

Verify the [CLI archive checksum](../fig-files/release.json) and each source hash. In an empty folder, run these commands for each fixture as `input.fig`, using fresh output names.

```sh
figcraft-cli --no-system-fonts convert input.fig copy.fig
figcraft-cli --no-system-fonts diff --json input.fig copy.fig
figcraft-cli --no-system-fonts convert input.fig copy.figcraft
figcraft-cli --no-system-fonts diff --json input.fig copy.figcraft
figcraft-cli --no-system-fonts convert --strict input.fig strict.fig
```

A diff with changed counts exits 1 and prints the differences. A strict refusal exits 1 and writes no file. Check the output in both cases.
