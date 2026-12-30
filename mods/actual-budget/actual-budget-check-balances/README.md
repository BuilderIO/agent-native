# Check balances

Choose **Import my budget → nYNAB → Check balances without importing**. Select a full YNAB plan JSON export up to 50 MB. The check reads the file locally and shows differences first. Close to discard the results.

Each account total includes opening entries and future transactions, skips deleted rows and counts a split once. A transfer contributes one entry to each account. Totals use the precision of the export. Actual rounds transactions to cents on import. This check does not predict category balances or reconcile against a bank.

To import, return to the standard importer and choose the file again. Removing this [Actual Budget change](../SOURCE.md) leaves budgets intact.
