# Which quote is current?

The [Keep latest mod](https://github.com/BuilderIO/agent-native/tree/b9c412b8fc27a7732cca5314ac5f607281feb174/mods/univer/univer-keep-latest) is optional. We checked the grouping function from version 2 of the Store patch for Univer 1.6.3. These checks ran on the function alone. We did not paste into a live workbook, create sheets or test undo.

| ID  | Quote date  | Price | Expected sheet |
| --- | ----------- | ----: | -------------- |
| Q1  | 2026-12-05  |    90 | Latest records |
| Q1  | 2026-12-03  |    88 | Excluded rows  |
| Q2  | 2026-12-03  |    40 | Review dates   |
| Q2  | 2026-12-03  |    45 | Review dates   |
| Q3  | unconfirmed |    50 | Review dates   |
| Q3  | 2026-12-02  |    58 | Review dates   |

We passed the six data rows to the unchanged partition function with ID first and Date second. All 720 row orders put the same quotes in each group. The input stayed unchanged. Replacing the five valid dates with spreadsheet date numbers produced the same groups.

To resolve both exceptions, change the date for Q2 at 45 to December 4, 2026, and the unconfirmed Q3 date to December 1, 2026. The latest prices become 90, 45 and 58. Three older rows remain and no rows need review. Use the actual confirmed dates when working with real quotes.
