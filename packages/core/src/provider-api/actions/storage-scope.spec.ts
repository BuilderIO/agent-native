import { describe, expect, it, vi } from "vitest";

import { runWithRequestContext } from "../../server/request-context.js";
import {
  createProviderCorpusJobAction,
  createProviderCorpusJobReadAction,
} from "../corpus-jobs.js";
import { createStagedDatasetActions } from "./staged-datasets.js";

describe("provider storage scope", () => {
  it.each([
    {},
    { orgId: "__legacy__" },
    { orgId: "__personal__" },
    { orgId: "a", orgScope: "personal" as const },
  ])(
    "refuses unresolved or conflicting scope before a provider or data access (%o)",
    async (context) => {
      const runtime = vi.fn();
      const options = { appId: "fixture", getRuntime: runtime };
      const dataset = createStagedDatasetActions({
        appId: "fixture",
        runtime: {
          list: runtime,
          getMeta: runtime,
          getRows: runtime,
          delete: runtime,
          aggregate: runtime,
        },
      });
      await runWithRequestContext(
        { userEmail: "actor@example.test", ...context },
        async () => {
          const jobs = createProviderCorpusJobAction(options);
          const reads = createProviderCorpusJobReadAction(options);
          await expect(jobs.run({ operation: "list" })).rejects.toThrow(
            /scope/,
          );
          await expect(reads.run({ operation: "list" })).rejects.toThrow(
            /scope/,
          );
          await expect(dataset.list.run({})).rejects.toThrow(/scope/);
          await expect(
            dataset.delete.run({ datasetId: "same" }),
          ).rejects.toThrow(/scope/);
          expect(runtime).not.toHaveBeenCalled();
        },
      );
    },
  );
});
