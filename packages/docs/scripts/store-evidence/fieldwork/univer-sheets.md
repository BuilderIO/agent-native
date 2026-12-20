# Univer Sheets · Community feedback

These upstream GitHub issues overrepresent breakage. Reports describe multirow deletion removing only the last selection, decimal separators being lost during entry and formulas that calculate in Univer but fail after export to other spreadsheets.

[How we selected reports](README.md#community-feedback)

| Date       | Source                                                    | Assessment | Experience                                                                                       |
| ---------- | --------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------ |
| 2026-12-11 | [GitHub](https://github.com/dream-num/univer/issues/8583) | Negative   | The upstream Sheets API rejected a worksheet-scoped name already used on another sheet.          |
| 2026-12-08 | [GitHub](https://github.com/dream-num/univer/issues/8546) | Negative   | In upstream 1.6.3, inserting a row left calculated values out of sync.                           |
| 2026-12-08 | [GitHub](https://github.com/dream-num/univer/issues/8548) | Negative   | An upstream filter border cut across merged report headers and could not be hidden.              |
| 2026-10-30 | [GitHub](https://github.com/dream-num/univer/issues/7981) | Negative   | Reproduced invisible spreadsheet cells in Chrome on Apple silicon.                               |
| 2026-09-13 | [GitHub](https://github.com/dream-num/univer/issues/7676) | Negative   | Adding a space after a comma prevented clicking the next SUM reference.                          |
| 2026-09-09 | [GitHub](https://github.com/dream-num/univer/issues/7658) | Negative   | Right-aligned italic Tahoma clipped part of a cell value.                                        |
| 2026-06-11 | [GitHub](https://github.com/dream-num/univer/issues/7060) | Negative   | Could select the same cell repeatedly during multiple selection.                                 |
| 2026-01-11 | [GitHub](https://github.com/dream-num/univer/issues/6457) | Negative   | Observed blurry canvas text at 125 percent display scaling on Linux.                             |
| 2025-11-05 | [GitHub](https://github.com/dream-num/univer/issues/6087) | Negative   | Numbers pasted from Excel acquired unexpected thousands separators.                              |
| 2025-11-03 | [GitHub](https://github.com/dream-num/univer/issues/6075) | Negative   | Deleting multiple selected rows removed only the last one in 0.10.14.                            |
| 2025-08-28 | [GitHub](https://github.com/dream-num/univer/issues/5760) | Negative   | Could still reorder a protected sheet in Chrome.                                                 |
| 2025-08-17 | [GitHub](https://github.com/dream-num/univer/issues/5699) | Negative   | Previously configured protected areas disappeared from the sidebar after adding another.         |
| 2025-07-07 | [GitHub](https://github.com/dream-num/univer/issues/5496) | Negative   | Clearing and retyping cell contents reset font styles.                                           |
| 2025-05-19 | [GitHub](https://github.com/dream-num/univer/issues/5228) | Negative   | A decimal comma was lost, changing 12.5 to 125 in a German locale.                               |
| 2025-02-14 | [GitHub](https://github.com/dream-num/univer/issues/4648) | Negative   | Observed custom asynchronous formula calls running sequentially.                                 |
| 2025-01-06 | [GitHub](https://github.com/dream-num/univer/issues/4432) | Negative   | An open-ended partial column reference produced a name error.                                    |
| 2024-12-19 | [GitHub](https://github.com/dream-num/univer/issues/4338) | Negative   | Traced a blank spreadsheet and error to a particular cell payload.                               |
| 2024-11-07 | [GitHub](https://github.com/dream-num/univer/issues/3994) | Negative   | Deleting separated row selections removed only the final row in 0.4.1.                           |
| 2024-10-15 | [GitHub](https://github.com/dream-num/univer/issues/3756) | Mixed      | A range reference calculated in Univer but failed in exported files opened in Excel and Numbers. |
| 2024-04-30 | [GitHub](https://github.com/dream-num/univer/issues/2139) | Negative   | A formula produced a value that the configured validation rule should have rejected.             |
