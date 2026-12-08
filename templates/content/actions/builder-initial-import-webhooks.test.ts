import { describe, expect, it } from "vitest";

import { serializeBuilderCmsSourceReadMetadataRecord } from "./_database-source-utils.js";

function readStep(args: {
  existing: string | null;
  startOffset: number;
  hasMore: boolean;
  initialImport: boolean;
}) {
  const json = serializeBuilderCmsSourceReadMetadataRecord({
    sourceTable: "blog-article",
    readState: "live",
    entryCount: 100,
    matchedRowCount: 100,
    progress: {
      requestedLimit: 100,
      pageSize: 100,
      startOffset: args.startOffset,
      nextOffset: args.startOffset + 100,
      fetchedEntryCount: 100,
      hasMore: args.hasMore,
      partial: args.hasMore,
      readMode: "builder-api",
    },
    ...(args.hasMore ? { activeReadSourceRowIds: ["entry-1"] } : {}),
    existingMetadataJson: args.existing,
    initialImport: args.initialImport,
  });
  const metadata = JSON.parse(json) as { activeReadIsInitialImport?: boolean };
  return { json, initial: metadata.activeReadIsInitialImport === true };
}

describe("Builder first import across several reads", () => {
  it("keeps an attach's read marked as the first import until it ends", () => {
    const attach = readStep({
      existing: null,
      startOffset: 0,
      hasMore: true,
      initialImport: true,
    });
    expect(attach.initial).toBe(true);
    const next = readStep({
      existing: attach.json,
      startOffset: 100,
      hasMore: true,
      initialImport: false,
    });
    expect(next.initial).toBe(true);
    const last = readStep({
      existing: next.json,
      startOffset: 200,
      hasMore: false,
      initialImport: false,
    });
    expect(last.initial).toBe(false);
  });

  it("doesn't mark a read a refresh starts", () => {
    const attach = readStep({
      existing: null,
      startOffset: 0,
      hasMore: true,
      initialImport: true,
    });
    const refresh = readStep({
      existing: attach.json,
      startOffset: 0,
      hasMore: true,
      initialImport: false,
    });
    expect(refresh.initial).toBe(false);
    const continued = readStep({
      existing: refresh.json,
      startOffset: 100,
      hasMore: true,
      initialImport: false,
    });
    expect(continued.initial).toBe(false);
  });

  it("doesn't keep the mark on an attach that read everything at once", () => {
    expect(
      readStep({
        existing: null,
        startOffset: 0,
        hasMore: false,
        initialImport: true,
      }).initial,
    ).toBe(false);
  });
});
