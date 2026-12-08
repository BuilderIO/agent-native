import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

// @ts-expect-error - plain JS shim helper without type declarations
import {
  CLI_FRESHNESS_PAIRS,
  resolveCliLaunch,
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

describe("resolveCliLaunch", () => {
  const roots: string[] = [];
  const builtBeforeCheckout = new Date("2026-01-01T00:00:00Z");
  const checkedOut = new Date("2026-01-02T00:00:00Z");
  const rebuilt = new Date("2026-01-03T00:00:00Z");

  afterEach(() => {
    for (const root of roots.splice(0)) {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  function writeAt(root: string, file: string, time: Date) {
    const full = path.join(root, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, "");
    fs.utimesSync(full, time, time);
  }

  function checkout({
    distTime,
    skipDist = [],
    sourceCheckout = true,
  }: {
    distTime: Date;
    skipDist?: string[];
    sourceCheckout?: boolean;
  }): string {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "cli-launch-"));
    roots.push(root);
    if (sourceCheckout) writeAt(root, "tsconfig.cli.json", checkedOut);
    for (const [source, dist] of CLI_FRESHNESS_PAIRS as Array<
      [string, string]
    >) {
      writeAt(root, source, checkedOut);
      if (!skipDist.includes(dist)) writeAt(root, dist, distTime);
    }
    return root;
  }

  it("runs dist once a build has stamped it newer than the checkout", () => {
    expect(
      resolveCliLaunch(checkout({ distTime: rebuilt })).useSourceFallback,
    ).toBe(false);
  });

  it("runs source when a no-op build left dist older than the checkout", () => {
    expect(
      resolveCliLaunch(checkout({ distTime: builtBeforeCheckout }))
        .useSourceFallback,
    ).toBe(true);
  });

  it("runs source when the CLI entry was never built", () => {
    const launch = resolveCliLaunch(
      checkout({ distTime: rebuilt, skipDist: ["dist/cli/index.js"] }),
    );
    expect(launch.distEntryExists).toBe(false);
    expect(launch.useSourceFallback).toBe(true);
  });

  it("stays on dist outside a source checkout however old dist is", () => {
    expect(
      resolveCliLaunch(
        checkout({ distTime: builtBeforeCheckout, sourceCheckout: false }),
      ).useSourceFallback,
    ).toBe(false);
  });
});
