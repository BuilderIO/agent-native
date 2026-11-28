import { existsSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  MODEL_NAMES,
  driftedCoverage,
  expectViolation,
  modelDir,
  parseTlcOutput,
  readModelManifest,
} from "./verify-state-machines.ts";

describe("state machine model manifests", () => {
  for (const model of MODEL_NAMES) {
    describe(model, () => {
      const manifest = readModelManifest(model);
      const configs = [
        ...manifest.checks.map((entry) => entry.config),
        ...manifest.mutations.map((entry) => entry.config),
        ...manifest.findings.map((entry) => entry.config),
      ];

      it("names a spec and configs that exist", () => {
        expect(existsSync(path.join(modelDir(model), manifest.spec))).toBe(
          true,
        );
        for (const config of configs) {
          expect(existsSync(path.join(modelDir(model), config))).toBe(true);
        }
      });

      it("has a quick check, so the default run proves something", () => {
        expect(manifest.checks.some((entry) => entry.tier === "quick")).toBe(
          true,
        );
        expect(manifest.mutations.length).toBeGreaterThan(0);
      });

      it("covers code that has not drifted from the model", () => {
        expect(manifest.coverage.code.length).toBeGreaterThan(0);
        expect(driftedCoverage(manifest)).toEqual([]);
      });
    });
  }
});

describe("parseTlcOutput", () => {
  it("reads state counts and depth from a passing run", () => {
    const outcome = parseTlcOutput(
      [
        "Model checking completed. No error has been found.",
        "97334 states generated, 20182 distinct states found, 0 states left on queue.",
        "The depth of the complete state graph search is 24.",
      ].join("\n"),
      "1.0",
    );
    expect(outcome).toEqual({
      kind: "pass",
      summary: "20182 distinct states of 97334 generated, depth 24, 1.0s",
    });
  });

  it("names the violated invariant and keeps the trace", () => {
    const outcome = parseTlcOutput(
      [
        "Error: Invariant NoDuplicateMerge is violated.",
        "Error: The behavior up to this point is:",
        "State 1: <Initial predicate>",
      ].join("\n"),
      "0.1",
    );
    expect(outcome.kind).toBe("violation");
    if (outcome.kind === "violation") {
      expect(outcome.invariant).toBe("NoDuplicateMerge");
      expect(outcome.trace).toContain("State 1");
    }
  });

  it("reports a liveness violation as temporal", () => {
    const outcome = parseTlcOutput(
      [
        "Error: Temporal properties were violated.",
        "Error: The following behavior constitutes a counter-example:",
      ].join("\n"),
      "0.1",
    );
    expect(outcome.kind === "violation" && outcome.invariant).toBe("temporal");
  });

  it("refuses output that is neither a pass nor a violation", () => {
    expect(() => parseTlcOutput("Parsing failed", "0.1")).toThrow(
      /did not finish/,
    );
  });
});

describe("expectViolation", () => {
  const expected = { config: "m.cfg", invariant: "Inv" };

  it("accepts the expected violation", () => {
    expect(
      expectViolation(
        { kind: "violation", invariant: "Inv", summary: "", trace: "" },
        expected,
      ),
    ).toBeNull();
  });

  it("flags a mutation that stopped failing", () => {
    expect(expectViolation({ kind: "pass", summary: "" }, expected)).toMatch(
      /gave a pass/,
    );
  });

  it("flags a different invariant failing instead", () => {
    expect(
      expectViolation(
        { kind: "violation", invariant: "Other", summary: "", trace: "" },
        expected,
      ),
    ).toMatch(/Other instead/);
  });
});
