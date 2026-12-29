# Confirm before writes

Adds one confirmation to SQL query tabs. It appears when a run can delete or change whole tables: `DROP`, `TRUNCATE`, or an `UPDATE` or `DELETE` without its own `WHERE` clause. When the text can be read more than one way, it asks.

Limits: it is not a general safety net. It does not check `MERGE` without a delete or update, `WHERE 1=1`, stored procedures, functions, saved scripts run elsewhere, grid edits or other tabs.

Built against [DbGate](https://github.com/dbgate/dbgate) 7.4.0 Community (`a2b36ee098b586811c89d5dcbe454c44023ee389`). DbGate is licensed under GPL-3.0, and so is `changes.patch`. No Premium feature is enabled or replaced.
