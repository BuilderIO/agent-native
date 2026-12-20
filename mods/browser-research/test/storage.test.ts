import * as NodeAssert from "node:assert/strict";
import * as NodeTest from "node:test";

import {
  ResearchRepository,
  exportWorkspaceMarkdown,
  type KeyValueStorageArea,
} from "../src/shared/storage.ts";

function createMemoryStorage(): KeyValueStorageArea {
  const map = new Map<string, unknown>();
  return {
    async get(key) {
      return map.has(key) ? { [key]: structuredClone(map.get(key)) } : {};
    },
    async set(items) {
      for (const [k, v] of Object.entries(items)) {
        map.set(k, structuredClone(v));
      }
    },
  };
}

void NodeTest.describe("explicit-only local research repository", () => {
  void NodeTest.it(
    "manages annotations and threaded local replies with reversible states",
    async () => {
      const repo = new ResearchRepository(createMemoryStorage());
      const initial = await repo.load();
      NodeAssert.equal(initial.annotations.length, 0);
      NodeAssert.equal(initial.nativeConnectOptIn, false);

      const { annotation } = await repo.addAnnotation({
        pageUrl: "https://example.com/paper#intro",
        pageTitle: "Paper",
        quote: "Privacy starts with zero passive collection.",
        note: "Check how this applies to MV3",
        workspaceId: initial.activeWorkspaceId,
      });
      NodeAssert.equal(annotation.normalizedUrl, "https://example.com/paper");
      NodeAssert.equal(annotation.resolved, false);

      const { reply } = await repo.addAnnotationReply(annotation.id, {
        role: "assistant",
        text: "activeTab limits access to explicit gestures.",
        sourceLabel: "Pasted from Desktop",
      });
      NodeAssert.equal(reply.role, "assistant");

      const resolvedState = await repo.toggleAnnotationResolved(annotation.id);
      NodeAssert.equal(resolvedState.annotations[0]?.resolved, true);
      const reopenedState = await repo.toggleAnnotationResolved(annotation.id);
      NodeAssert.equal(reopenedState.annotations[0]?.resolved, false);

      const afterReplyDel = await repo.deleteAnnotationReply(
        annotation.id,
        reply.id,
      );
      NodeAssert.equal(afterReplyDel.annotations[0]?.replies.length, 0);
      const afterAnnDel = await repo.deleteAnnotation(annotation.id);
      NodeAssert.equal(afterAnnDel.annotations.length, 0);
    },
  );

  void NodeTest.it(
    "manages workspaces, saved items, opt-in summaries, and Markdown export",
    async () => {
      const repo = new ResearchRepository(createMemoryStorage());
      const { workspace } = await repo.createWorkspace(
        "Zen vs Brave",
        "Extension comparison",
      );

      const { item } = await repo.addWorkspaceItem({
        workspaceId: workspace.id,
        kind: "page",
        title: "MV3 Sidebar APIs",
        url: "https://example.com/mv3",
        text: "Chromium uses sidePanel; Firefox uses sidebar_action.",
      });

      const { summary } = await repo.addWorkspaceSummary({
        workspaceId: workspace.id,
        prompt: "Key differences",
        text: "Both support MV3 with target-specific sidebar declarations.",
        includedItemIds: [item.id],
        sourceLabel: "Local Claude Code",
      });

      const state = await repo.load();
      const md = exportWorkspaceMarkdown(
        workspace,
        state.workspaceItems.filter((i) => i.workspaceId === workspace.id),
        state.annotations.filter((a) => a.workspaceId === workspace.id),
        state.workspaceSummaries.filter((s) => s.workspaceId === workspace.id),
      );

      NodeAssert.ok(md.includes("# Zen vs Brave"));
      NodeAssert.ok(md.includes(summary.text));
      NodeAssert.ok(md.includes("MV3 Sidebar APIs"));

      const afterDelete = await repo.deleteWorkspace(workspace.id);
      NodeAssert.equal(
        afterDelete.workspaces.some((w) => w.id === workspace.id),
        false,
      );
      NodeAssert.equal(afterDelete.workspaceItems.length, 0);
      NodeAssert.equal(afterDelete.workspaceSummaries.length, 0);
    },
  );
});
