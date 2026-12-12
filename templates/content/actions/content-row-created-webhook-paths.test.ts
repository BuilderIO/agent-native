import { readdirSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const QUEUES_ROW_CREATED =
  /\benqueueRowCreatedWebhooks\(|\bwriteCollectionFormRecord\(/;

const EXEMPT = new Set(["create-inline-content-database.ts"]);

const actionsDir = new URL(".", import.meta.url);
const sources = readdirSync(actionsDir)
  .filter((file) => file.endsWith(".ts") && !/\.(test|spec)\.ts$/.test(file))
  .map((file) => ({
    file,
    text: readFileSync(new URL(file, actionsDir), "utf8"),
  }));

describe("row.created webhook paths", () => {
  it("every action that announces new rows also queues their webhooks", () => {
    const announcing = sources.filter(({ text }) =>
      text.includes("announceContentRecordsCreated("),
    );
    expect(announcing.length).toBeGreaterThan(0);
    const missing = announcing
      .filter(({ file }) => !EXEMPT.has(file))
      .filter(({ text }) => !QUEUES_ROW_CREATED.test(text))
      .map(({ file }) => file);
    expect(missing).toEqual([]);
  });

  it("the form writer queues row.created itself", () => {
    const form = sources.find(
      ({ file }) => file === "submit-content-database-form.ts",
    );
    expect(form?.text).toContain("enqueueRowCreatedWebhooks(");
  });

  it("the exempt files still announce rows, so the exemption stays needed", () => {
    for (const file of EXEMPT) {
      const source = sources.find((candidate) => candidate.file === file);
      expect(source?.text).toContain("announceContentRecordsCreated(");
    }
  });
});
