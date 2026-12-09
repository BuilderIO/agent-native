import type { DocumentProperty } from "@shared/api";
import { contentDatabaseFormQuestions } from "@shared/database-form";
import { describe, expect, it } from "vitest";

import { databaseBulkEditableProperties } from "./DatabaseView";
import {
  databaseDependencyColumns,
  dependencyErrorMessage,
  withDependencyColumnsForLab,
} from "./dependencies";
import { contentFilterFields } from "./filter-kit";

function column(
  id: string,
  relation: Record<string, unknown> | null,
): DocumentProperty {
  return {
    definition: {
      id,
      name: id,
      type: relation ? "relation" : "text",
      databaseId: "tasks",
      options: relation ? { relation } : {},
    },
    value: null,
    editable: true,
  } as unknown as DocumentProperty;
}

const title = column("Notes", null);
const blockedBy = column("Blocked by", {
  databaseId: "tasks",
  dependency: "blocked_by",
});
const blocking = column("Blocking", {
  databaseId: "tasks",
  dependency: "blocking",
});
const plain = column("Client", { databaseId: "clients" });

describe("dependency columns", () => {
  it("finds the Blocked by and Blocking columns", () => {
    expect(databaseDependencyColumns([title, blockedBy, blocking])).toEqual({
      blockedBy,
      blocking,
    });
    expect(databaseDependencyColumns([title, plain])).toEqual({
      blockedBy: null,
      blocking: null,
    });
  });

  it("hides Blocking while the Lab is off and keeps Blocked by as a relation", () => {
    const properties = [title, blockedBy, blocking];
    expect(withDependencyColumnsForLab(properties, true)).toBe(properties);
    expect(withDependencyColumnsForLab(properties, false)).toEqual([
      title,
      blockedBy,
    ]);
  });

  it("offers Blocked by in bulk edit only with the Lab on, and never Blocking", () => {
    const properties = [title, blockedBy, blocking, plain];
    expect(
      databaseBulkEditableProperties(properties, { blockedBy: true }).map(
        (property) => property.definition.id,
      ),
    ).toEqual(["Notes", "Blocked by"]);
    expect(
      databaseBulkEditableProperties(properties).map(
        (property) => property.definition.id,
      ),
    ).toEqual(["Notes"]);
  });

  it("leaves Blocking out of the filter fields", () => {
    const keys = contentFilterFields([title, blockedBy, blocking], {
      nameLabel: "Name",
      choices: () => [],
    }).map((field) => field.id);
    expect(keys).toContain("Blocked by");
    expect(keys).not.toContain("Blocking");
  });

  it("leaves Blocking out of a collection form", () => {
    const keys = contentDatabaseFormQuestions({ formQuestions: [] }, [
      title,
      blockedBy,
      blocking,
    ]).map((question) => question.key);
    expect(keys).toContain("Blocked by");
    expect(keys).not.toContain("Blocking");
  });

  it("explains a refused loop in words", () => {
    expect(dependencyErrorMessage("DEPENDENCY_LOOP")).toMatch(
      /blocked by itself/,
    );
    expect(
      dependencyErrorMessage(
        Object.assign(new Error("x"), { errorCode: "DEPENDENCY_LOOP" }),
      ),
    ).toMatch(/blocked by itself/);
    expect(dependencyErrorMessage("SOMETHING_ELSE")).toBeUndefined();
  });
});
