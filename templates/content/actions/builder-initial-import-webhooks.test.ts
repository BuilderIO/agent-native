import { describe, expect, it } from "vitest";

import { serializeBuilderCmsSourceReadMetadataRecord } from "./_database-source-utils.js";

function readStep(args: {
  existing: string | null;
  startOffset: number;
  hasMore: boolean;
  initialImport: boolean;
  readState?: "live" | "error";
  suspiciousEmpty?: boolean;
}) {
  const json = serializeBuilderCmsSourceReadMetadataRecord({
    sourceTable: "blog-article",
    readState: args.readState ?? "live",
    entryCount: args.suspiciousEmpty ? 0 : 100,
    matchedRowCount: args.suspiciousEmpty ? 0 : 100,
    progress: {
      requestedLimit: 100,
      pageSize: 100,
      startOffset: args.startOffset,
      nextOffset: args.startOffset + 100,
      fetchedEntryCount: args.suspiciousEmpty ? 0 : 100,
      hasMore: args.hasMore,
      partial: args.hasMore,
      readMode: "builder-api",
    },
    ...(args.hasMore ? { activeReadSourceRowIds: ["entry-1"] } : {}),
    ...(args.suspiciousEmpty
      ? { suspiciousEmpty: true, sourceFetchState: "error" as const }
      : {}),
    existingMetadataJson: args.existing,
    initialImport: args.initialImport,
  });
  const metadata = JSON.parse(json) as { initialImportPending?: boolean };
  return { json, pending: metadata.initialImportPending === true };
}

describe("Builder first import across several reads", () => {
  it("keeps an attach's first import pending until a read completes", () => {
    const attach = readStep({
      existing: null,
      startOffset: 0,
      hasMore: true,
      initialImport: true,
    });
    expect(attach.pending).toBe(true);
    const next = readStep({
      existing: attach.json,
      startOffset: 100,
      hasMore: true,
      initialImport: false,
    });
    expect(next.pending).toBe(true);
    const last = readStep({
      existing: next.json,
      startOffset: 200,
      hasMore: false,
      initialImport: false,
    });
    expect(last.pending).toBe(false);
  });

  it("keeps it pending through a restart, an error and an empty read", () => {
    const attach = readStep({
      existing: null,
      startOffset: 0,
      hasMore: true,
      initialImport: true,
    });
    const restart = readStep({
      existing: attach.json,
      startOffset: 0,
      hasMore: true,
      initialImport: false,
    });
    expect(restart.pending).toBe(true);
    const failed = readStep({
      existing: restart.json,
      startOffset: 100,
      hasMore: false,
      initialImport: false,
      readState: "error",
    });
    expect(failed.pending).toBe(true);
    const empty = readStep({
      existing: failed.json,
      startOffset: 0,
      hasMore: false,
      initialImport: false,
      suspiciousEmpty: true,
    });
    expect(empty.pending).toBe(true);
    const done = readStep({
      existing: empty.json,
      startOffset: 0,
      hasMore: false,
      initialImport: false,
    });
    expect(done.pending).toBe(false);
  });

  it("doesn't mark reads after the first import completes", () => {
    const attach = readStep({
      existing: null,
      startOffset: 0,
      hasMore: false,
      initialImport: true,
    });
    expect(attach.pending).toBe(false);
    const refresh = readStep({
      existing: attach.json,
      startOffset: 0,
      hasMore: true,
      initialImport: false,
    });
    expect(refresh.pending).toBe(false);
    const continued = readStep({
      existing: refresh.json,
      startOffset: 100,
      hasMore: true,
      initialImport: false,
    });
    expect(continued.pending).toBe(false);
  });
});
