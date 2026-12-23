# WordCraft for Mac

December 20, 2026 · M4 Max · WordCraft 0.21.0 for Mac · [All 48 measurements in milliseconds](wordcraft.json)

These two studies use different documents, tasks and comparison apps. Only one task measures a verified save. Screenshot timing includes automation and cannot isolate the moment an editor paints the screen. We show the results separately and leave performance out of the grade.

## Editing a short report

Word for Mac 16.118.26121439 and WordCraft each opened a local copy of the same [seven-paragraph survey](fixtures/brief.docx). Each array in the data file follows the accepted pair order. The middle two values after sorting give the median when averaged.

| Task                        | Shortcut   | Word for Mac median | WordCraft median | Accepted pairs    |
| --------------------------- | ---------- | ------------------: | ---------------: | ----------------- |
| Save the edited DOCX        | Command-S  |           557.18 ms |        238.64 ms | 1, 6, 9, 10 of 10 |
| Select all seven paragraphs | Command-A  |           299.31 ms |        325.68 ms | 2, 3, 4, 6 of 12  |
| Clear the selection         | Left Arrow |           297.93 ms |        319.82 ms | 2, 3, 4, 6 of 12  |

We inserted “Annual ” at the start of the title before timing Save. We read the entire DOCX archive and checked all seven paragraph strings twice, then restored the original text before the next trial. This leaves layout, comments and tracked changes untested. Six pairs failed the CPU check, three of which also had uneven disk activity.

We compared the selection and cleared document with reference images. The same eight pairs failed the CPU or disk checks for both actions. Both editors reached each state by the first capture in all 16 accepted observations. Submitting the shortcut alone took about 210–216 ms. Word’s window was 1,120 × 720 points and WordCraft’s was 1,440 × 948. Capturing a larger window can take longer.

### Earlier Word checks

An [earlier standalone Word for Mac save check](README.md#local-saves-and-exports) took 340, 360, 341, 337 and 568 ms, with a median of 341 ms. It used a different verification procedure and had no matching native WordCraft runs. We kept it separate. In the browser, WordCraft flagged a missing font. Both [web viewers](README.md#first-and-last-pages) reached the first and last pages of a separate eight-page sample with Ctrl-Home and Ctrl-End.

## Navigating a long document

Google Docs ran signed out in Chrome for Testing 159.0.8154.6 with the reported frontend version `editors.documents-frontend_20261214.00_p7`. WordCraft for Mac opened the DOCX export of the [same public document](README.md#reading-a-five-page-document). All 20 uncompressed DOCX parts matched before and after testing. Both windows measured 1,440 × 948 points.

| Task                   | Shortcut           | Google Docs median | WordCraft median | Accepted pairs |
| ---------------------- | ------------------ | -----------------: | ---------------: | -------------- |
| Jump to the last entry | Command-Down Arrow |          624.99 ms |        326.55 ms | 2–7 of 7       |
| Return to the title    | Command-Up Arrow   |          619.76 ms |        320.13 ms | 2–7 of 7       |

We moved between the title and the last change history entry dated April 1, 2020, in a loaded document of 124 paragraphs. Unequal disk activity excluded the first pair. Each app went first in three accepted pairs. Two earlier calibration runs stopped in warmup. A one-pixel shift in the title led us to allow up to one physical pixel of vertical movement in both apps before starting a fresh series. All 24 final captures passed an independent check. WordCraft reached the target on the first capture and Docs needed two or three. Command submission alone took about 205–215 ms. The totals also include scrolling animation and screenshot polling.

### Earlier Docs checks

In a [separate export test](README.md#can-i-pass-along-the-revised-heading), Docs started with pasted survey text. Two File menu exports and two menu search exports preserved the revised heading. Eight attempts failed validation or automation. [WordCraft in the browser](README.md#what-survived-on-the-m5) opened the original survey and saved all four revised copies, with a missing font warning. In the [five-page search check](README.md#reading-a-five-page-document), Docs highlighted the result in the text and WordCraft showed it in a sidebar. Those browser checks do not contribute to either comparison.

## Timing and exclusions

Each series had a separate warmup. We started timing immediately before launching the command targeted to each window. We stopped when the first matching screenshot returned or the saved file passed verification. We excluded setup and the later screenshot confirmation. For visual checks we sampled the document on a 256 × 184 grid, required at least 1,400 changing samples and checked that the mean absolute RGB difference on those samples was below 4 from the target and above 12 from the opposite state. We checked stability again after 210 ms.

We excluded both sides of a pair if either incurred swap-ins or page-outs, disk activity exceeded 50 MB/s, disk rates differed by more than 20 MB/s, page-in rates differed by more than 2,000 per second, or competing work reached 100% CPU in one process or 150% combined. We kept all qualifying times regardless of speed.
