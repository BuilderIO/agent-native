import type { ContextPreview } from "@agent-native/core/shared/context-xray";
import type { ContentContextPathEntry } from "@shared/api";
import { describe, expect, it } from "vitest";

import { SCREEN_DOCUMENT_PREVIEW_CHARS } from "../../../shared/screen-document-preview";
import {
  agentContextSendCount,
  buildAgentContextRows,
  summarizeAgentContextRows,
} from "./agent-context-line";

const t = (key: string, options?: Record<string, unknown>) =>
  options ? `${key} ${JSON.stringify(options)}` : key;

type Section = ContextPreview["sections"][number];

function section(
  provenance: Section["provenance"],
  sourceRef: NonNullable<Section["sourceRef"]>,
  tokenCount = 40,
): Section {
  return {
    kind: "system",
    segmentId: `${provenance}:${sourceRef.path ?? ""}`,
    group: "system",
    label: sourceRef.path ?? provenance,
    provenance,
    governance: "inherited",
    tokenCount,
    tokenMethod: "estimate",
    sourceRef,
    contentHash: "hash",
    preview: "",
    timestamp: 0,
  };
}

const shortPage = { title: "Office hours are back", content: "We meet again." };

describe("buildAgentContextRows", () => {
  it("lists the page and the titles of your pages when nothing else is sent", () => {
    expect(buildAgentContextRows(shortPage, undefined, { t })).toEqual([
      {
        key: "page",
        name: "Office hours are back",
        meta: "agentContext.pageAll",
        detail: "agentContext.pageAllDetail",
      },
      {
        key: "your-pages",
        name: "agentContext.yourPages",
        meta: "agentContext.yourPagesMeta",
        detail: "agentContext.yourPagesDetail",
      },
    ]);
  });

  it("counts the words the snapshot carries when the page is cut off", () => {
    const content = "word ".repeat(SCREEN_DOCUMENT_PREVIEW_CHARS);
    const [page] = buildAgentContextRows(
      { title: "Recurring tasks are here", content },
      undefined,
      { t },
    );
    expect(page.meta).toBe("agentContext.pagePart");
    expect(page.detail).toBe(
      `agentContext.pagePartDetail ${JSON.stringify({
        shown: SCREEN_DOCUMENT_PREVIEW_CHARS / 5,
        total: SCREEN_DOCUMENT_PREVIEW_CHARS,
      })}`,
    );
  });

  it("counts a cut-off code block the way the whole page's count does", () => {
    const content = [
      "Intro.",
      "```",
      "code ".repeat(SCREEN_DOCUMENT_PREVIEW_CHARS),
      "```",
    ].join("\n");
    const [page] = buildAgentContextRows(
      { title: "Snippets", content },
      undefined,
      { t },
    );
    expect(page.detail).toBe(
      `agentContext.pagePartDetail ${JSON.stringify({ shown: 1, total: 1 })}`,
    );
  });

  it("treats a page at the cut-off as whole", () => {
    const content = `  ${"x".repeat(SCREEN_DOCUMENT_PREVIEW_CHARS)}  `;
    const [page] = buildAgentContextRows({ title: "", content }, undefined, {
      t,
    });
    expect(page.name).toBe("agentContext.untitled");
    expect(page.meta).toBe("agentContext.pageAll");
  });

  it("names the pages above from the nearest one up", () => {
    const rows = buildAgentContextRows(
      {
        ...shortPage,
        contextPath: [
          { id: "blog", kind: "page", title: "Blog", description: "" },
          { id: "year", kind: "database", title: "2026", description: "" },
        ],
      },
      undefined,
      { t },
    );
    expect(rows[1]).toEqual({
      key: "pages-above",
      name: "2026 · Blog",
      meta: `agentContext.pagesAbove ${JSON.stringify({ count: 2 })}`,
      detail: `agentContext.pagesAboveDetail ${JSON.stringify({ count: 2 })}`,
      leaveOutItem: "pages-above",
      leftOut: false,
    });
  });

  it("leaves out the space's own list unless it has a Description", () => {
    const blog = {
      id: "blog",
      kind: "page",
      title: "Blog",
      description: "",
    } as const;
    const space = {
      id: "files",
      kind: "database",
      title: "Personal",
      description: "",
    } as const;
    const rowsFor = (contextPath: ContentContextPathEntry[]) =>
      buildAgentContextRows(
        { ...shortPage, contextPath, spaceDatabaseId: "files" },
        undefined,
        { t },
      )
        .filter((row) => row.key !== "your-pages")
        .map((row) => row.name);
    expect(rowsFor([space])).toEqual(["Office hours are back"]);
    expect(rowsFor([blog, space])).toEqual(["Office hours are back", "Blog"]);
    expect(rowsFor([blog, { ...space, description: "Team notes." }])).toEqual([
      "Office hours are back",
      "Blog · Personal",
    ]);
  });

  it("adds the instructions and memory that are sent, in prompt order", () => {
    const preview = {
      sections: [
        section("framework-core", { scope: "framework" }),
        section("template", { scope: "template", path: "AGENTS.md" }),
        section("organization", { scope: "organization", path: "AGENTS.md" }),
        section("personal", { scope: "personal", path: "AGENTS.md" }),
        section("personal", {
          scope: "personal",
          path: "memory/INSTRUCTIONS.md",
        }),
        section("memory", { scope: "personal", path: "memory/MEMORY.md" }),
      ],
    };
    const rows = buildAgentContextRows(shortPage, preview, {
      t,
      workspaceName: "Pinecone Planner",
    });
    expect(rows.map((row) => [row.key, row.name])).toEqual([
      ["page", "Office hours are back"],
      ["your-pages", "agentContext.yourPages"],
      ["workspace", "Pinecone Planner"],
      ["instructions", "agentContext.instructions"],
      ["memory", "agentContext.memory"],
    ]);
  });

  it("leaves out empty files and memory, reference files and shared learnings", () => {
    const preview = {
      sections: [
        section(
          "organization",
          { scope: "organization", path: "AGENTS.md" },
          0,
        ),
        section("organization", { scope: "shared", path: "LEARNINGS.md" }),
        section("sql-workspace", { scope: "workspace" }),
        section("enterprise-workspace-core", {
          scope: "workspace",
          path: "brand.md",
        }),
        section("memory", { scope: "personal", path: "memory/MEMORY.md" }, 0),
        {
          ...section("memory", { scope: "personal", path: "memory/MEMORY.md" }),
          preview: "# Memory Index",
        },
      ],
    };
    expect(
      buildAgentContextRows(shortPage, preview, { t }).map((row) => row.key),
    ).toEqual(["page", "your-pages"]);
  });

  it("falls back to a generic workspace name", () => {
    const preview = {
      sections: [
        section("sql-workspace", {
          scope: "workspace-instruction",
          path: "instructions/tone.md",
        }),
      ],
    };
    const rows = buildAgentContextRows(shortPage, preview, {
      t,
      workspaceName: "  ",
    });
    expect(rows.find((row) => row.key === "workspace")).toMatchObject({
      name: "agentContext.workspace",
    });
  });

  it("doesn’t count the memory rules as your instructions", () => {
    const preview = {
      sections: [
        section("personal", {
          scope: "personal",
          path: "memory/INSTRUCTIONS.md",
        }),
      ],
    };
    expect(
      buildAgentContextRows(shortPage, preview, { t }).map((row) => row.key),
    ).toEqual(["page", "your-pages"]);
  });
});

describe("leaving things out of a chat", () => {
  const preview = {
    sections: [
      section("organization", { scope: "organization", path: "AGENTS.md" }),
      section("personal", { scope: "personal", path: "AGENTS.md" }),
      section("memory", { scope: "personal", path: "memory/MEMORY.md" }),
    ],
  };
  const page = {
    ...shortPage,
    contextPath: [
      { id: "blog", kind: "page", title: "Blog", description: "" },
    ] as ContentContextPathEntry[],
  };

  it("offers Leave out on the pages it’s in, your instructions and your memory only", () => {
    const rows = buildAgentContextRows(page, preview, { t });
    expect(rows.map((row) => [row.key, row.leaveOutItem])).toEqual([
      ["page", undefined],
      ["pages-above", "pages-above"],
      ["your-pages", undefined],
      ["workspace", undefined],
      ["instructions", "personal-instructions"],
      ["memory", "memory"],
    ]);
    expect(summarizeAgentContextRows(rows)).toEqual({
      more: 5,
      left: 0,
      pagesNotRead: false,
    });
  });

  it("strikes out what this chat left out and counts it apart", () => {
    const rows = buildAgentContextRows(page, preview, {
      t,
      leftOut: new Set(["pages-above", "memory"]),
    });
    expect(
      rows.map((row) => [row.key, row.leftOut ?? false, row.meta]),
    ).toEqual([
      ["page", false, "agentContext.pageAll"],
      ["pages-above", true, "agentContext.leftOut"],
      ["your-pages", false, "agentContext.yourPagesMeta"],
      ["workspace", false, "agentContext.workspaceMeta"],
      ["instructions", false, "agentContext.instructionsMeta"],
      ["memory", true, "agentContext.leftOut"],
    ]);
    expect(summarizeAgentContextRows(rows)).toEqual({
      more: 3,
      left: 2,
      pagesNotRead: false,
    });
  });

  it("locks the pages it’s in when the page it’s in isn’t shared, without naming it", () => {
    const rows = buildAgentContextRows(
      { ...shortPage, contextPath: [], parentNotShared: true },
      undefined,
      { t, leftOut: new Set(["pages-above"]) },
    );
    expect(rows[1]).toEqual({
      key: "pages-above",
      name: "agentContext.pagesAboveLocked",
      meta: "agentContext.pagesAboveLockedMeta",
      detail: "agentContext.pagesAboveLockedDetail",
      locked: true,
    });
    expect(summarizeAgentContextRows(rows)).toEqual({
      more: 1,
      left: 0,
      pagesNotRead: true,
    });
    expect(rows[2]).toMatchObject({
      key: "your-pages",
      detail: "agentContext.yourPagesDetail",
    });
  });

  it("lists the pages it did read when it stopped higher up", () => {
    const rows = buildAgentContextRows(
      { ...page, parentNotShared: true },
      undefined,
      { t },
    );
    expect(rows[1]).toMatchObject({ key: "pages-above", name: "Blog" });
    expect(rows[1]).not.toHaveProperty("locked");
  });

  it("lists the titles of your pages right after the pages it’s in, with no Leave out", () => {
    const rows = buildAgentContextRows(page, preview, { t });
    expect(rows[2]).toEqual({
      key: "your-pages",
      name: "agentContext.yourPages",
      meta: "agentContext.yourPagesMeta",
      detail: "agentContext.yourPagesDetail",
    });
  });

  it("says the pages it’s in are out of your pages’ titles once this chat left them out", () => {
    const detailWith = (leftOut: string[]) =>
      buildAgentContextRows(page, preview, {
        t,
        leftOut: new Set(leftOut),
      }).find((row) => row.key === "your-pages")?.detail;
    expect(detailWith(["pages-above"])).toBe(
      "agentContext.yourPagesDetailPagesAboveLeftOut",
    );
    expect(detailWith(["memory"])).toBe("agentContext.yourPagesDetail");
    expect(
      buildAgentContextRows(shortPage, preview, {
        t,
        leftOut: new Set(["pages-above"]),
      }).find((row) => row.key === "your-pages")?.detail,
    ).toBe("agentContext.yourPagesDetail");
  });
});

describe("agentContextSendCount", () => {
  const idle = { runs: { "run-1": {} } };

  it("grows when a send starts a run", () => {
    expect(agentContextSendCount(undefined)).toBe(0);
    expect(agentContextSendCount(idle)).toBe(1);
    expect(agentContextSendCount({ runs: { ...idle.runs, "run-2": {} } })).toBe(
      2,
    );
  });

  it("waits for a queued message to start its run", () => {
    const queued = { ...idle, queuedMessages: [{ id: "message-3" }] };
    expect(agentContextSendCount(queued)).toBe(agentContextSendCount(idle));
    expect(agentContextSendCount({ runs: { ...idle.runs, "run-3": {} } })).toBe(
      2,
    );
  });
});
