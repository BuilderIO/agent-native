# Thread Compaction Mode

Choose how each thread keeps its history: standard, eager (compact early) or stateless (start every turn fresh). Ask an agent to set it for any thread.

This mod changes the T3 server, so T3 builds and runs its own server beside its web client. It needs a host that builds server mods, such as Agent-Native Desktop or a T3 source checkout.

## Behavior and checks

- `standard` keeps the normal behavior.
- `eager` compacts early on every provider that can compact. Claude threads compact at 55% of the context window and Codex threads at 135,000 tokens. Antigravity, Cursor, Kiro, Muse, OpenCode and Pi threads get `/compact` after a turn that leaves them at or above 50% of the window or 150,000 tokens, whichever is lower. fx and ACP registry agents are not compacted.
- `stateless` starts each new turn with no history. Use it for watchdogs and relays.
- Set it by asking an agent, which uses `t3_thread_configure`, or with `compactionMode` on `t3_thread_launch`. A new worker does not inherit it.

## Source and adaptation

- `apps/server/src/mcp/toolkits/project/handlers.ts`
- `apps/server/src/mcp/toolkits/project/tools.ts`
- `apps/server/src/mcp/toolkits/thread/handlers.ts`
- `apps/server/src/mcp/toolkits/thread/tools.ts`
- `apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.test.ts`
- `apps/server/src/orchestration-v2/Adapters/ClaudeAdapterV2.ts`
- `apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.test.ts`
- `apps/server/src/orchestration-v2/Adapters/CodexAdapterV2.ts`
- `apps/server/src/orchestration-v2/EagerCompaction.test.ts`
- `apps/server/src/orchestration-v2/EagerCompaction.ts`
- `apps/server/src/orchestration-v2/Orchestrator.control-reads.test.ts`
- `apps/server/src/orchestration-v2/Orchestrator.ts`
- `apps/server/src/orchestration-v2/RuntimePolicy.ts`
- `apps/server/src/orchestration-v2/ThreadLaunchService.ts`
- `apps/server/src/provider/agentContextBudget.json`
- `apps/server/src/server.ts`
- `packages/contracts/src/orchestrationV2.ts`
- `packages/provider-core/src/server/ProviderAdapter.ts`

Start with the pinned T3 source and read the hunks in `changes.patch` alongside these files. Reapply to a disposable copy containing the other installed mods and local edits. If a file moved, locate the corresponding symbols by the unchanged lines around each hunk. Keep unrelated changes intact. Stop for review if the target is ambiguous or another mod changes the same behavior.

## Verify and undo

Build with the host adapter, which builds the server too. Set a thread to `stateless`, send two messages and check the second turn does not recall the first. Set it back to `standard`. Use Undo to restore the previous edition, which runs the stock server again.
