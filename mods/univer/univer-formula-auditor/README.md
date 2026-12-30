# Audit formulas

Select a cell in Univer Sheets and choose **Formulas > Audit formulas**, or right-click the cell and choose **Audit formulas**. The sidebar shows the formula, its result and intermediate calculations.

- **Precedents** are the cells and ranges the formula reads. They appear in green.
- **Dependents** are formulas that use the selected cell directly. They appear in orange. Select a plain value to see which formulas use it.
- Choose an address to follow the calculation, including across sheets. Edit a value to see the result update.
- Close the sidebar or press **Esc** to clear the highlights. Auditing leaves workbook values and formatting intact.

The sidebar lists direct references in the workbook and highlights up to 64 per group on the current sheet. It shows up to 24 distinct intermediate calculations. Some expressions need their surrounding formula or return multiple values and may have no separate step. The final value comes from the cell.

Built for the pinned Univer Sheets 1.6.3 edition. Licensed under Apache 2.0, as described in [SOURCE.md](../SOURCE.md).
