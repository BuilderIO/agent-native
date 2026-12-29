# Thread Compaction Mode

Choose how each thread keeps its history: `Standard`, `Eager` (compact early), or `Stateless` (start every turn fresh). Switch any thread from its native right-click menu, thread header menu, or agent tools, and audit high-context repeaters from the Usage page.

This mod changes the T3 server and web client, so T3 builds and runs its own server beside its web client. It needs a host that builds server mods, such as Agent-Native Desktop or a T3 source checkout.

## Behavior and checks

- `standard` keeps the normal behavior.
- `eager` compacts early on every provider that can compact. Claude threads compact at 55% of the context window and Codex threads at 135,000 tokens. Antigravity, Cursor, Kiro, Muse, OpenCode and Pi threads get `/compact` after a turn that leaves them at or above 50% of the window or 150,000 tokens, whichever is lower. fx and ACP registry agents are not compacted.
- `stateless` starts each new turn with no prior provider memory (the visible transcript stays intact). Use it only for self-contained loops, watchdogs, and relays.
- Right-click any thread in the sidebar (or open the thread header menu) to see the current mode (`Compaction: Standard`, `Compaction: Eager`, or `Compaction: Stateless`) and switch modes directly. Changes persist across restarts through `thread.metadata.update`.
- Open `Usage` -> `Tokens` -> `Breakdown: Threads` to inspect real per-thread input, cache-read, output, and total token usage from the local orchestration database. Click `Scan for repeaters` to analyze high-context threads: self-contained loops (scheduled tasks or repeated prompts) are recommended for `Stateless` with explicit memory implications and a confirmation step, while interactive high-context threads are recommended for `Eager`. Nothing is auto-applied, and every manual change offers an immediate `Undo`.
- Agents can also configure a thread with `t3_thread_configure` or set `compactionMode` on `t3_thread_launch`. A new worker does not inherit it.

## Source and adaptation

- `apps/server/src/auth/RpcAuthorization.ts`
- `apps/server/src/mcp/toolkits/project/handlers.ts`
- `apps/server/src/mcp/toolkits/project/tools.ts`
- `apps/server/src/mcp/toolkits/thread/handlers.ts`
- `apps/server/src/mcp/toolkits/thread/tools.ts`
- `apps/server/src/observability/RpcInstrumentation.ts`
- `apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.test.ts`
- `apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
- `apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.test.ts`
- `apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
- `apps/server/src/orchestration-v2/EagerCompaction.test.ts`
- `apps/server/src/orchestration-v2/EagerCompaction.ts`
- `apps/server/src/orchestration-v2/Orchestrator.control-reads.test.ts`
- `apps/server/src/orchestration-v2/Orchestrator.ts`
- `apps/server/src/orchestration-v2/ProjectionStore.ts`
- `apps/server/src/orchestration-v2/RuntimePolicy.ts`
- `apps/server/src/orchestration-v2/ThreadLaunchService.ts`
- `apps/server/src/provider/agentContextBudget.json`
- `apps/server/src/server.ts`
- `apps/server/src/usage/ThreadUsageAudit.test.ts`
- `apps/server/src/usage/ThreadUsageAudit.ts`
- `apps/server/src/ws.ts`
- `apps/web/src/components/Sidebar.tsx`
- `apps/web/src/components/threadActionMenu.logic.ts`
- `apps/web/src/components/threadCompactionMenu.test.ts`
- `apps/web/src/components/threadCompactionMenu.ts`
- `apps/web/src/components/usage/UsagePage.tsx`
- `apps/web/src/components/usage/UsageThreadsDrilldown.tsx`
- `apps/web/src/hooks/useThreadActionMenu.ts`
- `packages/client-runtime/src/operations/commands.ts`
- `packages/client-runtime/src/state/models.ts`
- `packages/client-runtime/src/state/server.ts`
- `packages/contracts/src/orchestrationV2.ts`
- `packages/contracts/src/orchestrationV2ShellWire.ts`
- `packages/contracts/src/rpc.ts`
- `packages/contracts/src/usage.ts`
- `packages/provider-core/src/server/ProviderAdapter.ts`

Start with the pinned T3 source and read the hunks in `changes.patch` alongside these files. Reapply to a disposable copy containing the other installed mods and local edits. If a file moved, locate the corresponding symbols by the unchanged lines around each hunk. Keep unrelated changes intact. Stop for review if the target is ambiguous or another mod changes the same behavior.

## Verify and undo

Build with the host adapter, which builds the server too. Right-click a thread, switch it to `Stateless`, restart T3, and verify the right-click menu still reads `Compaction: Stateless` and that a second message does not recall the first. Open `Usage` -> `Tokens` -> `Threads`, run `Scan for repeaters`, apply a recommendation, and test `Undo`. Use Undo in the mod manager to restore the previous edition, which runs the stock server again.
