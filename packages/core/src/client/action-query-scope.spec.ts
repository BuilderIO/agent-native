import { describe, expect, it } from "vitest";

import {
  ACTION_RESOURCES_META_KEY,
  ACTION_SELF_REFRESHING_META_KEY,
  actionQueryAffectedByChanges,
  actionQueryAffectedByResources,
} from "./action-query-scope.js";

const changed = new Set(["tables"]);

describe("actionQueryAffectedByResources", () => {
  it("never reaches a query that is not an action read", () => {
    expect(
      actionQueryAffectedByResources({ queryKey: ["other", "x"] }, changed),
    ).toBe(false);
  });

  it("reaches an action read that names no resources", () => {
    expect(
      actionQueryAffectedByResources({ queryKey: ["action", "x"] }, changed),
    ).toBe(true);
    expect(
      actionQueryAffectedByResources(
        {
          queryKey: ["action", "x"],
          meta: { [ACTION_RESOURCES_META_KEY]: [] },
        },
        changed,
      ),
    ).toBe(true);
  });

  it("reaches a read only when it names a changed resource", () => {
    const named = (tags: string[]) => ({
      queryKey: ["action", "x"],
      meta: { [ACTION_RESOURCES_META_KEY]: tags },
    });
    expect(actionQueryAffectedByResources(named(["tables"]), changed)).toBe(
      true,
    );
    expect(actionQueryAffectedByResources(named(["views"]), changed)).toBe(
      false,
    );
  });

  it("matches a record tag against its own record, its type, and type-wide changes", () => {
    const named = (tags: string[]) => ({
      queryKey: ["action", "x"],
      meta: { [ACTION_RESOURCES_META_KEY]: tags },
    });
    expect(
      actionQueryAffectedByResources(named(["design:d1"]), new Set(["design"])),
    ).toBe(true);
    expect(
      actionQueryAffectedByResources(
        named(["design:d1"]),
        new Set(["design:d1"]),
      ),
    ).toBe(true);
    expect(
      actionQueryAffectedByResources(
        named(["design:d1"]),
        new Set(["design:d2"]),
      ),
    ).toBe(false);
    expect(
      actionQueryAffectedByResources(named(["design"]), new Set(["design:d1"])),
    ).toBe(true);
    expect(
      actionQueryAffectedByResources(
        named(["design:d1:part"]),
        new Set(["design:d1:part"]),
      ),
    ).toBe(true);
    expect(
      actionQueryAffectedByResources(
        named(["design:d1"]),
        new Set(["design:d1:part"]),
      ),
    ).toBe(false);
  });

  it("matches structured sync changes by type and exact record id", () => {
    const named = (tags: unknown) => ({
      queryKey: ["action", "x"],
      meta: { [ACTION_RESOURCES_META_KEY]: tags },
    });
    expect(
      actionQueryAffectedByChanges(named(["design:d1"]), [
        { type: "design", id: "d1" },
      ]),
    ).toBe(true);
    expect(
      actionQueryAffectedByChanges(named(["design:d2"]), [
        { type: "design", id: "d1" },
      ]),
    ).toBe(false);
    expect(
      actionQueryAffectedByChanges(named(["design:d2"]), [{ type: "design" }]),
    ).toBe(true);
    expect(
      actionQueryAffectedByChanges(named(["design:layer:a:b"]), [
        { type: "design:layer", id: "a:b" },
      ]),
    ).toBe(true);
    expect(
      actionQueryAffectedByChanges(named(["design"]), [
        { type: "design:layer", id: "a:b" },
      ]),
    ).toBe(false);
  });

  it("uses every observer's tags when a query is shared, and stays conservative for untagged observers", () => {
    const shared = {
      queryKey: ["action", "x"],
      meta: { [ACTION_RESOURCES_META_KEY]: ["document"] },
      observers: [
        { options: { meta: { [ACTION_RESOURCES_META_KEY]: ["design:d1"] } } },
        { options: { meta: { [ACTION_RESOURCES_META_KEY]: ["document"] } } },
      ],
    };
    expect(actionQueryAffectedByResources(shared, new Set(["design:d1"]))).toBe(
      true,
    );
    expect(actionQueryAffectedByResources(shared, new Set(["design:d2"]))).toBe(
      false,
    );
    expect(
      actionQueryAffectedByResources(
        {
          queryKey: ["action", "x"],
          meta: { [ACTION_RESOURCES_META_KEY]: ["document"] },
          observers: [
            {
              options: {
                meta: { [ACTION_RESOURCES_META_KEY]: ["design:d1"] },
              },
            },
            { options: { meta: {} } },
          ],
        },
        new Set(["design:d2"]),
      ),
    ).toBe(true);
  });

  it("skips a self-refreshing read even when it names a changed resource", () => {
    expect(
      actionQueryAffectedByResources(
        {
          queryKey: ["action", "x"],
          meta: {
            [ACTION_SELF_REFRESHING_META_KEY]: true,
            [ACTION_RESOURCES_META_KEY]: ["tables"],
          },
        },
        changed,
      ),
    ).toBe(false);
    expect(
      actionQueryAffectedByResources(
        { queryKey: ["action", "x"], meta: { actionSelfRefreshing: true } },
        changed,
      ),
    ).toBe(false);
    expect(
      actionQueryAffectedByResources(
        {
          queryKey: ["action", "x"],
          meta: { [ACTION_SELF_REFRESHING_META_KEY]: false },
        },
        changed,
      ),
    ).toBe(true);
  });
});
