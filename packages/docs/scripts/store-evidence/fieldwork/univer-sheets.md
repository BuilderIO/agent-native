# Univer Sheets · Community feedback

One developer built a SQL spreadsheet but needed substantial setup code. Almost all reports are upstream GitHub issues, which skew toward failures. Users describe formulas pointing to the wrong rows after sorting and results falling out of sync after inserting columns.

On December 20, 2026, we added 21 reports. GitHub reports include earlier versions and may concern developer integrations. They cannot establish how often problems occur in the Store app or support a product rating.

[How we selected reports](README.md#community-feedback)

| Date       | Source                                                       | Assessment | Experience                                                                                       |
| ---------- | ------------------------------------------------------------ | ---------- | ------------------------------------------------------------------------------------------------ |
| 2026-12-20 | [GitHub](https://github.com/dream-num/univer/issues/8641)    | Negative   | Clicking a reference border while entering a formula left the sheet unresponsive to the pointer. |
| 2026-12-17 | [GitHub](https://github.com/dream-num/univer/issues/8624)    | Negative   | Copy and Cut indicated success when the browser denied clipboard access.                         |
| 2026-12-13 | [GitHub](https://github.com/dream-num/univer/issues/8602)    | Negative   | Reversing a comparison changed revenue assignments for item codes containing an asterisk.        |
| 2026-12-11 | [GitHub](https://github.com/dream-num/univer/issues/8583)    | Negative   | The upstream Sheets API rejected a worksheet-scoped name already used on another sheet.          |
| 2026-12-10 | [GitHub](https://github.com/dream-num/univer/issues/8576)    | Negative   | Tiny numbers rounded to zero in ROUNDUP and CEILING.                                             |
| 2026-12-08 | [GitHub](https://github.com/dream-num/univer/issues/8546)    | Negative   | In upstream 1.6.3, inserting a row left calculated values out of sync.                           |
| 2026-12-08 | [GitHub](https://github.com/dream-num/univer/issues/8548)    | Negative   | An upstream filter border cut across merged report headers and could not be hidden.              |
| 2026-12-02 | [GitHub](https://github.com/dream-num/univer/issues/8496)    | Negative   | Conditional formatting triggered spurious circular references and blocked calculation.           |
| 2026-11-26 | [GitHub](https://github.com/dream-num/univer/issues/8423)    | Negative   | Several math functions read hexadecimal text as a number.                                        |
| 2026-11-25 | [GitHub](https://github.com/dream-num/univer/issues/8408)    | Negative   | Could not use Indian digit grouping and date presets together.                                   |
| 2026-11-19 | [GitHub](https://github.com/dream-num/univer/issues/8332)    | Negative   | Calling a LAMBDA defined within LET returned a name error.                                       |
| 2026-11-14 | [GitHub](https://github.com/dream-num/univer/issues/8198)    | Negative   | SEARCH and SEARCHB failed to match wildcards.                                                    |
| 2026-11-10 | [GitHub](https://github.com/dream-num/univer/issues/8154)    | Negative   | A whole-column SUMIFS criterion froze calculation for minutes before a spill error.              |
| 2026-11-06 | [GitHub](https://github.com/dream-num/univer/issues/8111)    | Negative   | Closing an instance during calculation caused a locale error.                                    |
| 2026-11-01 | [GitHub](https://github.com/dream-num/univer/issues/7986)    | Negative   | Traced incorrect formula results to cached expressions.                                          |
| 2026-10-30 | [GitHub](https://github.com/dream-num/univer/issues/7981)    | Negative   | Reproduced invisible spreadsheet cells in Chrome on Apple silicon.                               |
| 2026-10-23 | [GitHub](https://github.com/dream-num/univer/issues/7939)    | Negative   | Positive numbers lost the specified color in a format preview.                                   |
| 2026-10-22 | [GitHub](https://github.com/dream-num/univer/issues/7937)    | Negative   | Recalculation rebuilt dependency ranges for unchanged formulas.                                  |
| 2026-10-11 | [GitHub](https://github.com/dream-num/univer/issues/7844)    | Negative   | Encountered a missing tab bar error embedding Sheets in HTML.                                    |
| 2026-10-09 | [GitHub](https://github.com/dream-num/univer/issues/7822)    | Negative   | Editing focus conflicted between two instances on one page.                                      |
| 2026-10-05 | [GitHub](https://github.com/dream-num/univer/issues/7807)    | Negative   | After sorting, formulas referenced data in other rows.                                           |
| 2026-09-13 | [GitHub](https://github.com/dream-num/univer/issues/7676)    | Negative   | Adding a space after a comma prevented clicking the next SUM reference.                          |
| 2026-09-09 | [GitHub](https://github.com/dream-num/univer/issues/7658)    | Negative   | Right-aligned italic Tahoma clipped part of a cell value.                                        |
| 2026-09-08 | [GitHub](https://github.com/dream-num/univer/issues/7643)    | Negative   | Edits in the formula bar did not persist.                                                        |
| 2026-09-07 | [GitHub](https://github.com/dream-num/univer/issues/7641)    | Negative   | Scrolling up after selecting a cell produced incorrect row heights and extra lines.              |
| 2026-09-01 | [GitHub](https://github.com/dream-num/univer/issues/7620)    | Negative   | Inserting a column left formula results at the original address.                                 |
| 2026-06-11 | [GitHub](https://github.com/dream-num/univer/issues/7060)    | Negative   | Could select the same cell repeatedly during multiple selection.                                 |
| 2026-01-11 | [GitHub](https://github.com/dream-num/univer/issues/6457)    | Negative   | Observed blurry canvas text at 125 percent display scaling on Linux.                             |
| 2025-11-05 | [GitHub](https://github.com/dream-num/univer/issues/6087)    | Negative   | Numbers pasted from Excel acquired unexpected thousands separators.                              |
| 2025-11-03 | [GitHub](https://github.com/dream-num/univer/issues/6075)    | Negative   | Deleting multiple selected rows removed only the last one in 0.10.14.                            |
| 2025-08-28 | [GitHub](https://github.com/dream-num/univer/issues/5760)    | Negative   | Could still reorder a protected sheet in Chrome.                                                 |
| 2025-08-17 | [GitHub](https://github.com/dream-num/univer/issues/5699)    | Negative   | Previously configured protected areas disappeared from the sidebar after adding another.         |
| 2025-07-07 | [GitHub](https://github.com/dream-num/univer/issues/5496)    | Negative   | Clearing and retyping cell contents reset font styles.                                           |
| 2025-05-19 | [GitHub](https://github.com/dream-num/univer/issues/5228)    | Negative   | A decimal comma was lost, changing 12.5 to 125 in a German locale.                               |
| 2025-02-14 | [GitHub](https://github.com/dream-num/univer/issues/4648)    | Negative   | Observed custom asynchronous formula calls running sequentially.                                 |
| 2025-01-06 | [GitHub](https://github.com/dream-num/univer/issues/4432)    | Negative   | An open-ended partial column reference produced a name error.                                    |
| 2024-12-19 | [GitHub](https://github.com/dream-num/univer/issues/4338)    | Negative   | Traced a blank spreadsheet and error to a particular cell payload.                               |
| 2024-11-10 | [Hacker News](https://news.ycombinator.com/item?id=42099219) | Mixed      | Found Univer powerful for building a SQL spreadsheet but needed substantial setup code.          |
| 2024-11-07 | [GitHub](https://github.com/dream-num/univer/issues/3994)    | Negative   | Deleting separated row selections removed only the final row in 0.4.1.                           |
| 2024-10-15 | [GitHub](https://github.com/dream-num/univer/issues/3756)    | Mixed      | A range reference calculated in Univer but failed in exported files opened in Excel and Numbers. |
| 2024-04-30 | [GitHub](https://github.com/dream-num/univer/issues/2139)    | Negative   | A formula produced a value that the configured validation rule should have rejected.             |
