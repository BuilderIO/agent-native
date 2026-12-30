import { describe, expect, it } from "vitest";

import listDocs from "./list-docs";
import readDoc from "./read-doc";
import readSourceFile from "./read-source-file";
import searchDocs from "./search-docs";
import searchSource from "./search-source";

describe("docs actions", () => {
  it("marks documentation reads and searches as read-only", () => {
    const actions = [
      listDocs,
      readDoc,
      readSourceFile,
      searchDocs,
      searchSource,
    ];

    expect(actions.map((action) => action.readOnly)).toEqual([
      true,
      true,
      true,
      true,
      true,
    ]);
    expect(actions.map((action) => action.requiresAuth)).toEqual([
      false,
      false,
      undefined,
      false,
      undefined,
    ]);
    expect(actions.map((action) => action.publicAgent)).toEqual([
      { expose: true, readOnly: true, requiresAuth: false },
      { expose: true, readOnly: true, requiresAuth: false },
      { expose: true, readOnly: true },
      { expose: true, readOnly: true, requiresAuth: false },
      { expose: true, readOnly: true },
    ]);
  });

  it("lists the current core docs content", async () => {
    const output = await listDocs.run({});

    // oracle-change: /docs/ is the start page; Getting Started has its own address.
    expect(output).toContain("[Agent-Native docs](/docs)");
    expect(output).toContain("[Getting Started](/docs/getting-started)");
    expect(output).toContain("[Onboarding & API Keys](/docs/onboarding)");
    expect(output).toContain("[Agent Resources](/docs/agent-resources)");
    expect(output).toContain("[Mail](/docs/template-mail)");
  });

  it("reads docs from the core docs source", async () => {
    const output = await readDoc.run({ slug: "onboarding" });

    expect(output).toContain("# Onboarding");
    expect(output).toContain("registerOnboardingStep");
  });

  it("searches docs that are not in the stale public markdown copy", async () => {
    const output = await searchDocs.run({ query: "registerOnboardingStep" });

    expect(output).toContain("Onboarding");
    expect(output).toContain("**Path:** /docs/onboarding");
  });

  it("finds Clips browser logging guidance", async () => {
    const output = await searchDocs.run({ query: "browser logs" });

    expect(output).toContain("Clips");
    expect(output).toContain("browser logs and network activity");
    expect(output).toContain("**Path:** /docs/template-clips-features");
  });
});
