# SOLIDWORKS, FreeCAD and SolidCraft speed test on Windows

We timed SOLIDWORKS Design Professional for Makers 2027 SP0.0, FreeCAD 26.3.0 and SolidCraft 0.71.0 on the same rented Windows PC (Shadow, AMD EPYC 7543P, 8 threads, 28 GB RAM, NVIDIA RTX A4500, Windows 11 Home 10.0.26300, 2389 × 1543) with the same file on December 27, 2026. The model is a 32.6 MB STEP file with 4,000 identical drilled plates, made by our own script. Each app opened it as one set of 4,000 bodies and used its own on-screen commands. The three jobs were opening the model, exporting it unchanged as STEP, and moving one corner plate by 10 mm. Each app did every job at least three times and the middle time counts. SolidCraft ran four rounds and the others three; with four, we take the average of the two middle times. The clock starts with the click that runs the command. It stops when the screen has stopped changing and the app responds again, or when the exported file is complete. Notices that disappear by themselves don’t count. Each app gets a tenth of a second per job without a deduction. Before every opening we cleared SolidCraft’s saved copy of the import. Each move was the first change after opening the file. FreeCAD took about 11 seconds after OK to apply it, though its preview already showed the move; in one practice try after earlier changes to the same plate, the move took half a second.

We also planned to time doubling the size of all parts. In our practice try, SOLIDWORKS didn’t finish within our 10-minute limit (it took about 14 minutes), and FreeCAD crashed twice, so we left that job out. SOLIDWORKS kept its default 3D Interconnect setting. It asks whether to run Import Diagnostics after opening, and its opening time ends at that question. We corrected one SOLIDWORKS opening time after a flicker in the screen corner stopped the clock late. We controlled the PC through a remote desktop, but the clock ran on the PC itself. The rented PC shut down before a fifth SolidCraft round. No fifth result could have changed a grade.

## Screen corner rule

A screen change lying wholly inside pixels 0,0 to 4,4 never counts as the finish. It is outside
every app. The rule applies to every counted step of all three apps, from the change logs.

## Times

Every row is in [runs.csv](runs.csv). Rows marked void are kept but not counted.

Rounds: SOLIDWORKS and FreeCAD three, SolidCraft four. A fifth SolidCraft round did not start
because the rented PC shut down. Scored with the fastest and the slowest possible fifth edit, no
letter changes. Score: SolidCraft A (100), FreeCAD D (15.9), SOLIDWORKS D (12.6).

## How the rows were recorded

The rows in runs.csv were first typed from the PC's screen, because the PC shut down (a clean
power-off at 20:25:09, cause not recorded) before its files could be copied. Rounds 2 and 3 ran in
place; the round 1 edits ran in fresh apps afterwards, with the model opened by hand.

Checked later against the PC's own files: all 34 rows match its times.csv. For all 20 counted Open
and edit steps, the last change in the step's log, leaving out the screen corner, equals the recorded
time. Only SOLIDWORKS round 3 Open had changes in that corner (35.947 s corrected to 26.358 s).

Exports: all 10 counted exports were read back with 4,000 valid parts at 1598 x 998 x 4 mm and the
same volume ([checks.txt](checks.txt)).

## Against the Mac test

This test replaces the Mac test of SolidCraft and FreeCAD on these pages, so all three apps share
one PC and one scale. The Mac runs stay in ../solidcraft-freecad.

## FreeCAD's part move

Practice 0.463 s, counted 11.07, 12.06 and 10.88 s. Same command (Edit > Placement > OK) and plate.
In practice the plate had been changed twice before; each counted move was the first change after
opening. In the counted logs the Placement box stays open with no redraw until about 11 s after OK,
then closes as the whole window redraws (593,709 pixels). The recorded time is that redraw. The
likely cause is FreeCAD updating all imported parts on the first change; that is not proven.

The preview in FreeCAD's Placement box already shows the plate moved before OK takes effect (checked
in the round 2 pictures), so the time is how long FreeCAD takes to apply the move, not how long the
plate takes to appear moved. All three apps are timed from the button that commits the move. The
previews in SOLIDWORKS and SolidCraft were not compared.
