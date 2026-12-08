import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  lazyActionModule,
  loadActionsFromStaticRegistry,
} from "@agent-native/core/server";
import { describe, expect, it } from "vitest";

import getDataProgram from "../../actions/get-data-program";
import {
  deriveGroundingActionNames,
  hasDataQueryAttempt,
  registerGroundingActions,
} from "./real-data-actions";

const projectRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

const { default: actionsRegistry } = await import(
  `${pathToFileURL(path.join(projectRoot, ".generated/actions-registry.ts")).href}?cacheBust=${Date.now()}`
);

const CORE_GROUNDING_ACTIONS = [
  "provider-api-request",
  "provider-corpus-job",
  "query-staged-dataset",
  "github-repo-files",
];

describe("grounding derivation", () => {
  it("derives the core provider-api actions from the shipped registry", () => {
    const derived = deriveGroundingActionNames(
      loadActionsFromStaticRegistry(actionsRegistry),
    );
    expect(
      CORE_GROUNDING_ACTIONS.filter((name) => !derived.includes(name)),
    ).toEqual([]);
  });

  it("leaves cached-result reads out of the derived set", () => {
    expect(getDataProgram.grounding).toBeUndefined();
    expect(
      deriveGroundingActionNames(
        loadActionsFromStaticRegistry(actionsRegistry),
      ),
    ).not.toContain("get-data-program");
  });

  it("fails at first use rather than at registration when the flag is missing", () => {
    expect(() => hasDataQueryAttempt([{ name: "gong-calls" }])).toThrow(
      /never registered/,
    );
    expect(() => registerGroundingActions([])).not.toThrow();
    expect(() => hasDataQueryAttempt([{ name: "gong-calls" }])).toThrow(
      /no action grounding metadata was found/,
    );
  });

  it("derives grounding metadata from deploy-generated lazy action modules", () => {
    const registry = {
      "grounded-query": lazyActionModule(
        "grounded-query",
        {
          tool: { description: "Query a dataset", parameters: {} },
          grounding: true,
          run: { __agentNativeLazyFunction: true },
        },
        async () => ({}),
      ),
      "get-data-program": lazyActionModule(
        "get-data-program",
        {
          tool: { description: "Read a cached program", parameters: {} },
          run: { __agentNativeLazyFunction: true },
        },
        async () => ({}),
      ),
    };

    const groundingNames = deriveGroundingActionNames(
      loadActionsFromStaticRegistry(registry),
    );
    registerGroundingActions(groundingNames);

    expect(hasDataQueryAttempt([{ name: "grounded-query" }])).toBe(true);
    expect(groundingNames).toEqual(["grounded-query"]);
  });
});
