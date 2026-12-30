# Highlight duplicates

Select cells and choose **Highlight duplicates** from the Data tab or the right-click menu. Choose **Values** to find repeats anywhere in the selection or **Rows** to compare the selected columns together. Every occurrence is highlighted, including the first. Change the selection to check another range. Press Esc or close the sidebar to clear the highlights.

Matches ignore case and extra spaces. Empty cells and empty rows do not count. Numbers and text are distinct. Include a header only if you want it treated as data.

- **Copy unique rows to new sheet** keeps the first occurrence of each distinct row, even in Values mode.
- **Trim extra spaces** keeps every nonempty row.

Both actions copy the selected columns in order, keeping the original capitalization and replacing runs of whitespace with a single space. Formulas are copied as calculated values. The original sheet stays unchanged. Undo once to remove the new sheet.
