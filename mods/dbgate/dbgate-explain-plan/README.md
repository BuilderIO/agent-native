# Explain plan

Adds an **Explain plan** button to SQL query tabs for PostgreSQL, MySQL, MariaDB and SQLite.

It accepts one read-only SELECT (the selection, or the statement at the cursor) and sends a plain `EXPLAIN`, never `ANALYZE`. Limits: estimates only; it uses a separate connection, so temporary tables and uncommitted changes are not visible; the database may evaluate some expressions while planning; MySQL and MariaDB show a join order rather than a tree; query parameters must be replaced with values first.

Built against [DbGate](https://github.com/dbgate/dbgate) 7.4.0 Community (`a2b36ee098b586811c89d5dcbe454c44023ee389`). DbGate is licensed under GPL-3.0, and so is `changes.patch`. No Premium feature is enabled or replaced.
