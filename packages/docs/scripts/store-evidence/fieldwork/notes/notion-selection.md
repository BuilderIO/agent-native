# Selecting text in Notion and StackEdit

On December 21, 2026 we used Notion 7.48.0 for Mac and StackEdit 5.15.4
in Chrome 159.0.8154.108 on the same M4 Max. This comparison covers text
selection. It says nothing about opening pages, loading databases or
syncing changes. AppFlowy was outside this test.

## Reproduce the selections

Use four short paragraphs in each editor. Keep the last sentence on one line.
The source file has one empty line between paragraphs and ends in a newline.

```text
Harbor schedule

North ridge opens at noon.

East harbor closes at dusk.

South trail starts at the gate.
```

1. Select “South” in the last paragraph. Press Command-Shift-Right. The
   selection should run from the S through the period after “gate”.
2. Start separately with the full sentence selected from left to right.
   Press Shift-Left. The selection should end after the e in “gate” and
   leave the period unselected. We discarded a different shortcut during
   calibration because it treated punctuation differently across editors.

Check each starting selection against its own reference image. Measure
from key dispatch to the second consecutive frame matching the calibrated
final selection. Verify the same pixels again after 280 ms. Reject a pair
if the target takes longer than 1.6 seconds, either editor loses focus,
the selection differs, memory pressure rises or paging or swap counters change.

## Results in milliseconds

We ran one warmup pair per task, then six pairs each. For the first measured
round StackEdit went first for extending and Notion went first for shortening.
We reversed those orders each round. All 12 measured pairs passed.
The gaps between medians were smaller than one 60 Hz refresh interval
(16.7 ms). These observations carry no speed grade.

| Task                          | Editor    | Rounds 1–6 (ms)                                                  | Median (ms) |
| ----------------------------- | --------- | ---------------------------------------------------------------- | ----------: |
| Select to the end of the line | Notion    | 53.006375, 53.197084, 53.077542, 40.205542, 52.128166, 29.389791 |      52.567 |
| Leave out the final period    | Notion    | 48.479708, 42.083792, 37.091667, 53.746625, 29.4265, 33.412875   |      39.588 |
| Select to the end of the line | StackEdit | 40.916708, 23.945292, 47.32525, 36.878625, 50.381166, 45.727917  |      43.322 |
| Leave out the final period    | StackEdit | 44.545916, 53.127541, 32.713917, 26.709625, 28.591167, 24.852833 |      30.653 |

## Input and build fingerprints (SHA-256)

- Source text `3173628dfcd88db7a1878e6e30cee577b19479bc44798fa2978a5ab4d70ddb48`
- `manifest.9841283e03f435423068.js` · `5cdecfc2ccb5b97b4e4a8e735cc334015bcea7141785e990634205c95d017f67`
- `app.4a860d498cf8c210e5e8.js` · `22b7592066be7e4319e43acdf34a15ab46982faf24d002150153b8e40a18d6ae`
- `vendor.bc2ba2c5746645190c07.js` · `a0e61379993dac0c83c3d186e6d82b31d2ec4227e4fe507b99531f042ad95572`
