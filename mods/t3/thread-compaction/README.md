# Thread Compaction Mode

**[See the preview and installation options in the Agent-Native Store →](https://www.agent-native.com/apps/mods/thread-compaction/?utm_source=github&utm_medium=referral&utm_content=thread-compaction-readme)**

Choose how each thread keeps its history: `Standard`, `Eager` (compact early), `Stateless` (start every turn fresh), or opt-in `Loop` (start every turn fresh with a small per-thread replace-only Markdown note loaded as passive data). Switch any thread from its native right-click menu, thread header menu, or agent tools, inspect or edit its Loop note from the header or menu, and audit high-context repeaters from the Usage page.

This mod changes the T3 server and web client, so T3 builds and runs its own server beside its web client. It needs a host that builds server mods, such as Agent-Native Desktop or a T3 source checkout.

## Behavior and checks

- `standard` keeps the normal behavior.
- `eager` compacts early on every provider that can compact. Claude threads compact at 55% of the context window and Codex threads at 135,000 tokens. Antigravity, Cursor, Kiro, Muse, OpenCode and Pi threads get `/compact` after a turn that leaves them at or above 50% of the window or 150,000 tokens, whichever is lower. fx and ACP registry agents are not compacted.
- `stateless` starts each new turn with no prior provider memory (the visible transcript stays intact). Use it only for self-contained loops, watchdogs, and relays.
- `loop` (opt-in) starts each new turn in a fresh provider session while preserving the single T3 transcript and normal provider caching, and automatically loads that thread's bounded replace-only Markdown note (max 4,000 chars, 4,096 UTF-8 bytes, 80 lines) as fenced passive data. Nothing is auto-summarized; the agent can explicitly replace or clear the note via `t3_thread_configure` when minimal state must carry to the next turn.
- Notes are stored per-thread inside T3's orchestration database (never in shared repo files or live settings), scoped to the thread's project and worktree, protected by monotonic `expectedLoopNoteRevision` optimistic concurrency checks, and preserved across restarts. Switching worktrees clears the prior workspace's note so state never bleeds across workspaces, and deleted threads scrub their notes during maintenance.
- Right-click any thread in the sidebar (or open the thread header menu) to see the current mode (`Compaction: Standard`, `Compaction: Eager`, `Compaction: Stateless`, or `Compaction: Loop`), switch modes directly, or open `Loop note…` to view, edit, or clear the note. When a thread is in `Loop` mode (or has a saved dormant note), the thread header also displays a compact repeat-icon button with a tooltip to open the same native dialog.
- Open `Usage` -> `Tokens` -> `Breakdown: Threads` to inspect real per-thread input, cache-read, output, and total token usage from the local orchestration database. Click `Scan for repeaters` to analyze high-context threads: self-contained loops (scheduled tasks or repeated prompts) are recommended for `Stateless` with explicit memory implications and a confirmation step, while interactive high-context threads are recommended for `Eager`. Threads already in `Loop` mode are recognized and kept, and any thread's mode can be switched to `Loop` (with memory-impact confirmation and `Undo`) or its note inspected directly.
- Agents can read or update a thread's `compactionMode` and `loopNote` (with optional `expectedLoopNoteRevision`) via `t3_thread_configure`, or pass `compactionMode` and an initial `loopNote` on `t3_thread_launch`. New workers do not inherit compaction mode or Loop notes.

## Source and adaptation

- `apps/server/src/auth/RpcAuthorization.ts`
- `apps/server/src/mcp/toolkits/core.test.ts`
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
- `apps/server/src/orchestration-v2/LoopNote.test.ts`
- `apps/server/src/orchestration-v2/LoopNote.ts`
- `apps/server/src/orchestration-v2/Orchestrator.control-reads.test.ts`
- `apps/server/src/orchestration-v2/Orchestrator.ts`
- `apps/server/src/orchestration-v2/ProjectionMaintenance.ts`
- `apps/server/src/orchestration-v2/ProjectionStore.ts`
- `apps/server/src/orchestration-v2/ProviderTurnStartService.ts`
- `apps/server/src/orchestration-v2/RuntimePolicy.ts`
- `apps/server/src/orchestration-v2/ThreadLaunchService.ts`
- `apps/server/src/provider/agentContextBudget.json`
- `apps/server/src/server.ts`
- `apps/server/src/usage/ThreadUsageAudit.test.ts`
- `apps/server/src/usage/ThreadUsageAudit.ts`
- `apps/server/src/ws.ts`
- `apps/web/src/components/Sidebar.tsx`
- `apps/web/src/components/chat/ChatHeader.tsx`
- `apps/web/src/components/chat/LoopNoteControls.tsx`
- `apps/web/src/components/threadActionMenu.logic.ts`
- `apps/web/src/components/threadCompactionMenu.test.ts`
- `apps/web/src/components/threadCompactionMenu.ts`
- `apps/web/src/components/usage/UsagePage.tsx`
- `apps/web/src/components/usage/UsageThreadsDrilldown.tsx`
- `apps/web/src/hooks/useThreadActionMenu.ts`
- `apps/web/src/routes/__root.tsx`
- `packages/client-runtime/src/operations/commands.ts`
- `packages/client-runtime/src/state/models.ts`
- `packages/client-runtime/src/state/server.ts`
- `packages/contracts/src/loopNote.ts`
- `packages/contracts/src/orchestrationV2.ts`
- `packages/contracts/src/orchestrationV2ShellWire.ts`
- `packages/contracts/src/rpc.ts`
- `packages/contracts/src/usage.ts`
- `packages/provider-core/src/server/ProviderAdapter.ts`

Start with the pinned T3 source and read the hunks in `changes.patch` alongside these files. Reapply to a disposable copy containing the other installed mods and local edits. If a file moved, locate the corresponding symbols by the unchanged lines around each hunk. Keep unrelated changes intact. Stop for review if the target is ambiguous or another mod changes the same behavior.

## Verify and undo

Build with the host adapter, which builds the server too. Right-click a thread, switch it to `Loop`, open `Loop note…` from the menu or thread header, save a short Markdown note, restart T3, and verify the mode, saved note, and revision persist while each new turn starts in a fresh session carrying the note as passive data (and leaving `Stateless` unchanged). Clear the note or switch back to `Standard`, and test `Usage` -> `Tokens` -> `Threads` -> `Scan for repeaters` with manual apply and `Undo`. Use Undo in the mod manager to restore the previous edition, which runs the stock server again.
