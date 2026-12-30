# Compare sheets

Compare two sheets cell by cell and highlight changed, added, and removed values right on the grid.

- Choose **Review > Compare Sheets**, or right-click a sheet tab or cell and choose **Compare Sheets...**.
- Pick the sheet to compare against and review the live difference count before confirming.
- Changed, added, and removed cells highlight non-destructively directly on your active sheet with hover tooltips and a top bar to step with **Prev** and **Next**, create a side-by-side **Summary** sheet, or press **Esc** to clear highlights immediately.
- Both original sheets stay intact, and creating a summary sheet undoes in a single step.

## Source and verification

Apply `changes.patch` to the pinned GridCraft `v0.20.0` revision (`fc9fd456b70041e7beced6d295085b83349c3ea3`). Open a workbook with two versions of a quote sheet, run **Review > Compare Sheets**, confirm live amber/green/red cell highlights and top bar counts, press **Esc** to verify highlights clear cleanly, and verify creating and undoing the summary sheet leaves both source sheets untouched.
