import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

// @ts-expect-error - plain JS shim helper without type declarations
import {
  CLI_FRESHNESS_PAIRS,
  markCliDistFresh,
  shouldUseSourceFallback,
  supportsNodeVersion,
} from "../../bin/launcher.js";

const fresh = (over: Partial<Record<string, unknown>> = {}) => ({
  sourceExists: true,
  distExists: true,
  sourceMtimeMs: 1,
  distMtimeMs: 2,
  ...over,
});

describe("shouldUseSourceFallback", () => {
  it("never falls back to source in an installed package (regression guard)", () => {
    expect(
      shouldUseSourceFallback({
        isSourceCheckout: false,
        sourceEntryExists: true,
        distEntryExists: true,
        freshness: [fresh({ sourceMtimeMs: 999, distMtimeMs: 1 })],
      }),
    ).toBe(false);
  });

  it("stays on dist even when dist is missing, if not a source checkout", () => {
    expect(
      shouldUseSourceFallback({
        isSourceCheckout: false,
        sourceEntryExists: true,
        distEntryExists: false,
        freshness: [],
      }),
    ).toBe(false);
  });

  it("falls back to source when dist is missing in a source checkout", () => {
    expect(
      shouldUseSourceFallback({
        isSourceCheckout: true,
        sourceEntryExists: true,
        distEntryExists: false,
        freshness: [],
      }),
    ).toBe(true);
  });

  it("does not fall back when there is no source entry", () => {
    expect(
      shouldUseSourceFallback({
        isSourceCheckout: true,
        sourceEntryExists: false,
        distEntryExists: false,
        freshness: [],
      }),
    ).toBe(false);
  });

  it("falls back when a source file is newer than its dist output", () => {
    expect(
      shouldUseSourceFallback({
        isSourceCheckout: true,
        sourceEntryExists: true,
        distEntryExists: true,
        freshness: [fresh({ sourceMtimeMs: 10, distMtimeMs: 5 })],
      }),
    ).toBe(true);
  });

  it("uses dist when it is at least as fresh as source", () => {
    expect(
      shouldUseSourceFallback({
        isSourceCheckout: true,
        sourceEntryExists: true,
        distEntryExists: true,
        freshness: [fresh({ sourceMtimeMs: 5, distMtimeMs: 10 })],
      }),
    ).toBe(false);
  });

  it("ignores freshness pairs where a side is missing", () => {
    expect(
      shouldUseSourceFallback({
        isSourceCheckout: true,
        sourceEntryExists: true,
        distEntryExists: true,
        freshness: [
          fresh({ distExists: false, sourceMtimeMs: 999, distMtimeMs: 0 }),
        ],
      }),
    ).toBe(false);
  });
});

describe("supportsNodeVersion", () => {
  it("enforces the package's exact Node 22.22.0 minimum", () => {
    expect(supportsNodeVersion("22.15.1")).toBe(false);
    expect(supportsNodeVersion("22.22.0")).toBe(true);
    expect(supportsNodeVersion("24.0.0")).toBe(true);
  });
});

describe("markCliDistFresh", () => {
  it("keeps a checkout on dist after a build that re-emitted nothing", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "cli-dist-fresh-"));
    const pairs = CLI_FRESHNESS_PAIRS as Array<[string, string]>;
    const builtBeforeCheckout = new Date("2026-01-01T00:00:00Z");
    const checkedOut = new Date("2026-01-02T00:00:00Z");
    for (const [source, dist] of pairs) {
      for (const [file, time] of [
        [dist, builtBeforeCheckout],
        [source, checkedOut],
      ] as const) {
        const full = path.join(root, file);
        fs.mkdirSync(path.dirname(full), { recursive: true });
        fs.writeFileSync(full, "");
        fs.utimesSync(full, time, time);
      }
    }
    const decide = () =>
      shouldUseSourceFallback({
        isSourceCheckout: true,
        sourceEntryExists: true,
        distEntryExists: true,
        freshness: pairs.map(([source, dist]) => ({
          sourceExists: true,
          distExists: true,
          sourceMtimeMs: fs.statSync(path.join(root, source)).mtimeMs,
          distMtimeMs: fs.statSync(path.join(root, dist)).mtimeMs,
        })),
      });
    expect(decide()).toBe(true);

    markCliDistFresh(
      fs,
      (relativePath: string) => path.join(root, relativePath),
      new Date("2026-01-03T00:00:00Z"),
    );

    expect(decide()).toBe(false);
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("skips a dist entry the build did not produce", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "cli-dist-fresh-"));

    markCliDistFresh(
      fs,
      (relativePath: string) => path.join(root, relativePath),
      new Date(),
    );

    expect(fs.readdirSync(root)).toEqual([]);
    fs.rmSync(root, { recursive: true, force: true });
  });
});
