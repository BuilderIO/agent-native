# Unpivot columns

Turn columns into rows on a new sheet. Keep the original intact.

- Select the columns to unpivot (or any cell inside a contiguous table with a header row) and choose **Data > Unpivot Columns** or right-click and choose **Unpivot Columns...**.
- Columns to the left of your selected columns stay checked as ID columns by default, and you can toggle any column and rename the Attribute and Value headers before running.
- Output lands on a new worksheet with a frozen bold header row, auto-sized columns, and preserved number formats. Your source sheet stays untouched, and a single **Undo** removes the generated sheet.

## Source and verification

Apply `changes.patch` to the pinned GridCraft `v0.20.0` revision (`fc9fd456b70041e7beced6d295085b83349c3ea3`). Select monthly columns in a wide sales table, open **Unpivot Columns**, verify the live row count, confirm to create the normalized sheet, check preserved currency formats and frozen top row, and verify that **Undo** removes the new sheet in one step. Disabling the mod removes the command cleanly without touching workbooks.
