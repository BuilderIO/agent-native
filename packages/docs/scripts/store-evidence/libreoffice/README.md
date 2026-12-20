# LibreOffice round trip on Apple silicon

On 20 December 2026, LibreOffice 26.8.3.1 on an Apple M4 Max running macOS 27.2 saved all 60 original fixtures in their original formats. All 60 retained the selected content. The raw field comparison matched 57 files. Three Word documents used different XML for the tested settings, as detailed below. A second isolated run reproduced the checks.

[Results by fixture](results.csv) include the build ID, package and content verdicts, formula and stored result counts, raw Word and slide differences, errors and SHA-256 digests of both files. Each package verdict covers the original and saved ZIP, XML parsing and internal relationship targets. All 120 packages passed. The checker caught nine deliberate changes in memory, including a wrong formula, wrong cached value and changes to the three Word settings below.

| Format | Result                                | Compared                                                                                                                                                                                                                                                                                                       |
| ------ | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| XLSX   | 20/20                                 | Sheet names and visibility, cell addresses, labels and inputs, exact formula strings in F2 through F9 and stored numeric results. All 160 formulas matched. All 160 stored results agreed with the originals and independent Python calculations from B through E within 1e-10 absolute or relative tolerance. |
| DOCX   | 20/20 after interpretation, 17/20 raw | Paragraph and table order, text and table rows, headings, list levels and numbering formats, breaks, tabs, hyperlinks, bookmarks, alignment, indentation and selected run formatting.                                                                                                                          |
| PPTX   | 20/20                                 | Three slides per deck, order, slide size, text, shape presets, positions and sizes to 0.1 point, backgrounds, selected formatting, links, notes, tables, chart types and cached series data where present.                                                                                                     |

## Word differences

The raw columns follow the fixture checker’s field selection. The normalized check uses these fixtures’ left-to-right paragraph direction. It compares active tab stops, including position, type and leader. It does not generalize these rules to arbitrary documents.

- W08 retained the left tab at 3500 twips. Writer added a clear instruction at 720 before that stop. The original checker reads only the first tab entry.
- W14 stored right alignment as `w:jc w:val="end"` for “Approved”.
- W19 stored the 720-twip left indent as `w:start="720"` in place of `w:left="720"`.

## Replay

Keep these files together. Supply the original `xlsx.zip`, `docx.zip` and `pptx.zip` from `packages/docs/public/store-preview/samples/office`. The script pins all three archive digests and checks the 20 filenames per format. It excludes the separate exports. Case names and field extraction come from `packages/docs/scripts/store-evidence/fieldwork/office/fidelity` in the source checkout. The replay uses only Python 3.9+ standard library modules.

From this folder on Apple silicon macOS with /usr/bin/python3 available, run the following with a new CSV path.

```sh
archives="../../../public/store-preview/samples/office"
bash replay-mac.sh "$archives" repeat.csv
```

The wrapper downloads the [official arm64 image](https://download.documentfoundation.org/libreoffice/stable/26.8.3/mac/aarch64/LibreOffice_26.8.3_MacOS_aarch64.dmg) and checks its [published digest](https://download.documentfoundation.org/libreoffice/stable/26.8.3/mac/aarch64/LibreOffice_26.8.3_MacOS_aarch64.dmg.mirrorlist), the app signature, The Document Foundation signer, Gatekeeper assessment and architecture. The recorded run was accepted as Notarized Developer ID. To reuse an independently obtained copy of this exact DMG, pass its path as the third argument. This also works if the stable download moves. The image mounts read-only. The wrapper ejects it and removes its own temporary directory on exit. A supplied image remains yours.

For another platform or an already verified LibreOffice executable, run the Python script directly. Use the equivalent absolute paths for your machine.

```sh
python3 -IB replay.py /path/to/soffice /path/to/source-archives repeat.csv
```

Each replay sets a fresh temporary home, cache and LibreOffice profile, uses headless same-format conversion into a separate temporary folder, then deletes the working files. Use a new result filename. A nonzero exit indicates a failed check or an incomplete run. Compare all columns except `saved_sha256` across runs of the same build. ZIP timestamps and document metadata can change. The saved digests identify the recorded copies, which were removed after verification.

## Limits

These synthetic examples share templates. The test covers one unedited open and save per file in each run. It cannot establish recalculation after edits, successful reopening in Microsoft Office, full chart editability, font availability, visual fidelity or performance. Fontconfig emitted cache-directory warnings. No page or slide was rendered for visual inspection. External links were compared as data. No link was followed. A field match does not imply identical XML or a general compatibility percentage.
