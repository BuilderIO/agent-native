# Ask an assistant about SQL

Adds an **Ask assistant about selection** context menu command to DBeaver's SQL editor (`SQLEditorBase`). When the user explicitly selects SQL and clicks **Send**, only the selected SQL text, the sanitized SQL dialect id, and the user's question are queued on a local loopback bridge for an authorized Agent-Native assistant. Connections, credentials, query results, and database schema never leave DBeaver, and the plugin never executes SQL.

## Where to find it and how to verify

1. Turn on **Ask an assistant about SQL** in Agent-Native for DBeaver, then launch DBeaver from Agent-Native.
2. Open a SQL editor tab, select a SQL snippet, right-click inside the editor, and choose **Ask assistant about selection** (placed after the Copy menu group).
3. Review the read-only **Selected SQL (the only thing sent)** preview, pick a connected assistant, edit the question, and click **Send**.
4. Confirm the reply appears in the dialog and can be copied (**Copy reply**) or inserted below the selection as `-- ` SQL line comments (**Insert below as comment**).
5. Turn the assistant off in Agent-Native. Verify the live bridge disables immediately (`set_enabled: false`), clears the assistant roster and pending queue, refuses new questions, and returns to plain DBeaver on next launch without the bundle entry in `bundles.info`.

## Affected files and symbols

`changes.patch` is an additive Eclipse/OSGi plugin source tree compiled by the trusted host build script (`native/dbeaver-assistant/build.ts`) into `agent-native/mods/dbeaver/assistant.jar`:

- `META-INF/MANIFEST.MF`: OSGi bundle metadata (`Bundle-SymbolicName: com.agentnative.dbeaver.assistant;singleton:=true`, `Bundle-Version: 1.1.0`, `JavaSE-21`, lazy activation, Eclipse/DBeaver/Gson dependencies).
- `plugin.xml`: registers `org.eclipse.ui.startup` (`Startup`), command `com.agentnative.dbeaver.assistant.ask`, handler `AskHandler` scoped to `org.jkiss.dbeaver.ui.editors.sql.SQLEditorBase`, and context menu contribution `popup:org.jkiss.dbeaver.ui.editors.sql.SQLEditor.EditorContext?after=group.copy`.
- `src/com/agentnative/dbeaver/assistant/Startup.java`: `Startup.earlyStartup()` starts `AssistantBridge` only when launched by Agent-Native with `AGENT_NATIVE_DBEAVER_TOKEN` and `AGENT_NATIVE_DBEAVER_BRIDGE_FILE`; plain launches remain inert.
- `src/com/agentnative/dbeaver/assistant/AskHandler.java`: `AskHandler.execute()` reads only `ITextSelection` from the active `ITextEditor`, enforces `Payload.MAX_SQL`, and opens `AskDialog`.
- `src/com/agentnative/dbeaver/assistant/AskDialog.java`: SWT/JFace modal showing the exact SQL payload, assistant selector, question input, polling reply box, clipboard copy, and comment-only insertion (`-- ` prefixed lines).
- `src/com/agentnative/dbeaver/assistant/AssistantBridge.java`: loopback-only HTTP server (`127.0.0.1`, ephemeral port) with bearer token auth, strict `Host` check, `Origin` rejection, `rw-------` bridge descriptor, bounded queue (`MAX_PENDING = 8`), and allow-listed actions (`set_enabled`, `sync_assistants`, `claim_pending_mentions`, `post_thread_reply`).
- `src/com/agentnative/dbeaver/assistant/Payload.java`: strict input validator (`MAX_SQL = 6000`, `MAX_QUESTION = 500`, control-character rejection, dialect regex `^[a-z0-9_.-]{1,40}$` so connection strings cannot pass through).
- `test/BridgeTest.java`: plain-JVM tests verifying `Payload` boundaries, loopback auth/host/origin checks, queue bounds, reply concatenation, and live opt-out behavior.

## Invariants and interactions

- Signed bundle untouched: `DBeaverApp.ts` writes a private `-configuration` directory (`bundles.info`) and isolated `DBEAVER_DATA` / `-data` profile so the signed `DBeaver.app` bundle and the user's personal `~/Library/DBeaverData` are never modified or read.
- Trusted compilation and validation stay outside the mod package: `native/dbeaver-assistant/build.ts` owns `--release 21`, `-Xlint:all`, deterministic `--date 2026-01-01T00:00:00Z` JAR packaging, and `BridgeTest` execution. `DBeaverApp.ts` validates the package via `readModPackage`, verifies the pinned release baseline (`039e17ab96283211c8a649da4612036f305fe51978c84e4f7bf171cc95ec7eda`) and package digest, and checks `assistant.jar` against `DBEAVER_ASSISTANT.jarSha256` before adding it to `bundles.info`.
- No SQL execution path exists in the plugin or in `DBeaverApp.ts` (`BRIDGE_ACTIONS` allow-lists only `sync_assistants`, `claim_pending_mentions`, and `post_thread_reply`).
- Screenshot note: `assets/preview-1.webp` is the approved synthetic DBeaver 26.3.0 SQL editor capture from `listings.json`; a dedicated highlighted-SQL Ask dialog capture is tracked separately by the Store media pipeline.

## Adapting to upstream or local changes

If a new DBeaver release changes `SQLEditorBase`, `BaseDialog`, `UIUtils`, `SQLEditor.EditorContext`, or Eclipse/Gson bundle versions, inspect the target DBeaver release plugins and update the Java sources, `plugin.xml`, or `MANIFEST.MF` inside `changes.patch`. Rebuild and verify deterministically with:

```bash
node native/dbeaver-assistant/build.ts --jdk <JDK home> --dbeaver <DBeaver.app/Contents/Eclipse> --check
```

Then update `version`, `base`, and `metadata` in `mod.json`, regenerate `agent-native/mods/dbeaver/assistant.jar` if bytecode changed, and update the pinned `DBEAVER_ASSISTANT` constants in `apps/desktop/src/electron/DBeaverApp.ts`.

## Tests, failure cases and Undo

- `apps/desktop/src/electron/DBeaverApp.test.ts` verifies the package and JAR digests, tamper refusal, profile isolation and live opt-out.
- `scripts/build-dbeaver-assistant.test.ts` builds twice from `changes.patch` against stub APIs and compares the JAR entries and `Payload.class` bytes with the committed bundle. The full build runs `BridgeTest.java` against installed DBeaver plugins.
- Failure cases: a missing or tampered package, mismatched `base`/`bundleId`/`bundleVersion`/`jarSha256`, or tampered `assistant.jar` fails closed before `bundles.info` is written or DBeaver is launched. Launching with `assistantEnabled: false` omits the bundle entry and bridge env vars completely.
- Undo: turn off **Ask an assistant about SQL** (`setAssistant(false)`). While DBeaver is open, the bridge disables immediately and refuses actions; on next launch, `prepareProfile` regenerates `bundles.info` without the assistant bundle while keeping the user's workspace scripts and saved connections intact.
