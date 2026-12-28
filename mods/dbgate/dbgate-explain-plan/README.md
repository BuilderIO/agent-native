# Explain plan

Adds an **Explain plan** button to SQL query tabs for PostgreSQL, MySQL, MariaDB and SQLite.

It accepts one statement that starts with `SELECT` or `WITH` and has no semicolon inside it and does not contain the word `DELIMITER` and does not contain the word `DELIMITER` (the selection, or the statement at the cursor) and sends a plain `EXPLAIN`, never `ANALYZE`. It runs on a connection of its own, in a read-only transaction that is rolled back (SQLite's `EXPLAIN QUERY PLAN` only compiles the statement). Limits: estimates only; temporary tables and uncommitted changes are not visible; the database may evaluate some expressions while planning; MySQL and MariaDB show a join order rather than a tree; query parameters must be replaced with values first; connections that ask for a password are not supported.

Built against [DbGate](https://github.com/dbgate/dbgate) 7.4.0 Community (`a2b36ee098b586811c89d5dcbe454c44023ee389`). DbGate is licensed under GPL-3.0, and so is `changes.patch`. No Premium feature is enabled or replaced.
