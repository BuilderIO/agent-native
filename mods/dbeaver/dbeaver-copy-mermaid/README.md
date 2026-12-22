# Copy Mermaid

Reopen DBeaver after installing. Select one or more tables in the database navigator and choose **Copy Mermaid** from the context menu. Paste directly into a README. The dialog shows the relationships and the Markdown on your clipboard. Use **Copy Markdown** to copy it again, or Escape to close.

The plugin reads column and constraint metadata from DBeaver's active connections. It does not query rows or send the schema to an assistant. Referenced tables outside the selection appear by name only. Select them too to include their columns. Refresh the tables in DBeaver after schema changes.

Names and type expressions are normalized for Mermaid. Each foreign key produces one relationship, including composite keys. Nullability and unique keys determine cardinality. Solid lines indicate identifying relationships. The native diagram shows the same schema with DBeaver styling. Your Markdown viewer determines the final layout.

Uninstall the mod and reopen DBeaver to remove the command. Your databases, workspace and other mods stay in place.

## Verification

Build against DBeaver Community 26.3.0 with JDK 25. The shared compiler applies the additive plugin patch in a temporary directory, targets Java 21 and runs the schema tests.

```sh
node native/dbeaver-assistant/build.ts --jdk "$JAVA_HOME" --dbeaver "$DBEAVER_HOME" --package agent-native/mods/dbeaver/dbeaver-copy-mermaid --check
```
