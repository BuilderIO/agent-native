# Structured HTML source editing proof of concept

HTML remains the source of truth. The Code Layer Projection supplies source locations. The two existing source actions share the editor’s inline file writer and collaboration transaction. There are no database migrations in this patch.

## Action contract

Read the file through `read-source-file` for its version hash and authored source. Passing a persistent `nodeId` returns the node, its source text and inline declarations. Pass `depth` (0–8) for descendants. The initial file or existing `get-code-layer-projection` response exposes the IDs in `data-agent-native-node-id`. An element without this attribute cannot be targeted by the structured API.

Pass the file ID, design ID and expected version hash to `apply-source-edit`. Its new edit kinds are:

| Kind                  | Inputs                                                                                                                 |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `insert-node`         | Static container `parentId`, optional `beforeId`, `tag: "p"` and plain `text`                                          |
| `move-node`           | Paragraph `nodeId`, `expectedParentId`, destination `parentId`, optional sibling `beforeId`                            |
| `update-text`         | Leaf `nodeId`, literal `expectedSourceText` (entities preserved), plain `text`                                         |
| `update-inline-style` | `nodeId`, `property` (color, background-color, font-size or padding), `expectedValue` (null means absent), new `value` |

Each success returns the committed version hash, primary node ID and affected node IDs. Structured operations require persistent IDs and explicit closing tags. The insert assigns its UUID before the commit and returns that same ID after the transaction. Moving cuts and reinserts the original span. Structured writes refuse ambiguous targets, locked ancestors and recognized runtime-owned structures. Broader framework ownership detection, arbitrary tags and declarations, cross-file moves and client replay keys remain future work.

The default rejects a stale file hash. Opting into `rebaseDisjoint` rechecks the node and property preconditions at commit time. It tolerates disjoint writes and can retry one lost collaboration compare-and-swap using a fresh lease. A target changed away and back to an identical value satisfies a value precondition. A client that loses its receipt must read back before retrying an insert.

## Persistence trace

1. `actions/read-source-file.ts` uses `server/source-workspace.ts#readLiveSourceFile`. The internal `collab` source marker means the collaboration row exists and its live text could be read. A failed read raises an explicit error.
2. `actions/apply-source-edit.ts` snapshots history and calls the editor’s `writeInlineSourceFile`. Its callback compiles against the detached live Yjs document inside the existing design mutation transaction.
3. The writer validates access, locked layers and source integrity. SQL file bytes and the version-conditional collaboration snapshot commit together. The core `packages/core/src/collab/ydoc-manager.ts#withPreparedYDocMutation` publishes the new document to its local cache after that transaction succeeds.
4. A separately authenticated client reads the saved file and rebuilds its source projection. The presentation page opens the saved HTML through the regular browser rendering path.

## Reproduce

Run two fresh local Design production servers on different ports using one disposable PostgreSQL database and a shared auth secret, with local registration enabled. From the repository root run:

```sh
CHROMIUM_PATH=/usr/bin/chromium pnpm exec tsx templates/design/scripts/structured-source-bench.ts http://127.0.0.1:16487 http://127.0.0.1:16488
```

The runner creates independent login sessions for one disposable account, a 128-row board and a small style board. It deletes its boards on completion. The results in [two-process.jsonl](./two-process.jsonl) include each trial and median/range. Output sizes measure serialized action payloads before HTTP compression. The index cost is a fresh local projection build on saved bytes. Compile cost measures a subsequent in-memory leaf operation on that index. Mutation times cover the HTTP action. Render times include mutation, fresh navigation and verification of actual iframe DOM and script execution. Alternating trials use identical source, operation and result for each pair.

On this run the two servers retained both writes in all 10 concurrent pairs with no client retries. One of two conflicting style updates succeeded, and the other received HTTP 409. Deleted-parent and locked-ancestor attempts received HTTP 409. A client discarded its receipt body after the success response headers arrived; a separate session read the complete acknowledged change. Before the editor visited the design, the new paragraph was immediately readable, editable and movable by its returned ID. Its bytes, preserved ID, parent and running script were independently verified. A scoped source patch updated an authored shared variable on the smaller board and Chromium measured its computed color.

| Median, ten paired trials              | Exact source edit | Structured edit |
| -------------------------------------- | ----------------: | --------------: |
| Read payload                           |           8,512 B |           213 B |
| Action mutation                        |          32.49 ms |        30.85 ms |
| Mutation through verified fresh render |         610.75 ms |       486.67 ms |

These figures characterize a local loopback run on shared hardware. Use payload size (under 300 B for this leaf), zero partial writes and both disjoint changes in every trial as initial targets. The overlapping timing ranges call for repeated hardware-controlled runs before adopting latency limits. This PoC does not establish hosted production latency, recovery after a server or database crash, or safe client replay when a request is interrupted before acknowledgment.
