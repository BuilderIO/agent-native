# Why the comparison key matters

On December 20, 2026, we ran these two statements separately in SQLite 3.54.0. Both describe the same orders. Only the amount for order 41 changes.

```sql
SELECT 41 AS id, 12 AS amount UNION ALL SELECT 42, 8;
SELECT 41 AS id, 15 AS amount UNION ALL SELECT 42, 8;
```

With the optional Compare results mod enabled in DBeaver Community, start in the first grid. Right-click, choose **Compare results**, select the second result and choose **id**. Both columns happen to be unique in each result. Only the order ID identifies the same order after the edit.

| Input                                              | Key    | What the comparison reported                         |
| -------------------------------------------------- | ------ | ---------------------------------------------------- |
| Both complete results                              | id     | One changed cell. Order 41 went from 12 to 15.       |
| Both complete results                              | amount | Two removed cells for 12 and two added cells for 15. |
| Second result in reverse row order                 | id     | The same single edit to order 41.                    |
| Second result compared with its reordered copy     | id     | No differences.                                      |
| Second result as the starting grid                 | id     | The amount changed from 15 to 12.                    |
| Only the first row supplied from the second result | id     | One changed cell and two removed cells for order 42. |

For the last case we supplied a truncated result and separately set the second tab’s partial flag. The warning said that the other tab had more rows. The comparison can only use rows already loaded. Fetch all rows on both sides before treating a removal as evidence of a deletion. We also replaced the second ID with a duplicate and then with NULL. Both were rejected as keys.

## What we checked

We passed SQLite’s integer results to the comparison class in the [distributed mod](https://github.com/BuilderIO/agent-native/blob/b9c412b8fc27a7732cca5314ac5f607281feb174/mods/dbeaver/dbeaver-compare-results/mod.json) for DBeaver Community 26.3.0. We checked the JAR against its published SHA-256, used the [grid adapter’s numeric representation](https://github.com/BuilderIO/agent-native/blob/b9c412b8fc27a7732cca5314ac5f607281feb174/mods/dbeaver/dbeaver-compare-results/changes.patch#L167-L185) and compared every returned cell with the expected key, column, change and values. We also checked the [coverage warning and key validation](https://github.com/BuilderIO/agent-native/blob/b9c412b8fc27a7732cca5314ac5f607281feb174/mods/dbeaver/dbeaver-compare-results/changes.patch#L239-L285).

This exercise tested the comparison code directly. We did not open DBeaver or DataGrip, test the menu, synchronize tables or measure speed.
