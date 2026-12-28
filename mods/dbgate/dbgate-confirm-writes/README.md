# Confirm before writes

Adds one confirmation to SQL query tabs. It appears only when a run contains an UPDATE or DELETE without its own WHERE clause.

Limits: it is not a general safety net. It does not check TRUNCATE, DROP, MERGE, `WHERE 1=1`, stored procedure or `DO` block bodies, saved scripts run elsewhere, grid edits or other tabs. SQL Server statements written without semicolons are only recognised at the start of a line.

Built against [DbGate](https://github.com/dbgate/dbgate) 7.4.0 Community (`a2b36ee098b586811c89d5dcbe454c44023ee389`). DbGate is licensed under GPL-3.0, and so is `changes.patch`. No Premium feature is enabled or replaced.
