import * as NodeAssert from "node:assert/strict";
import * as NodeTest from "node:test";

import { applyConfirmedTabGroups } from "../src/shared/browserApi.ts";
import type { TabCandidate, ProposedTabGroup } from "../src/shared/types.ts";

void NodeTest.test(
  "asks for permission before accessing tab groups and rejects changed tabs before moving any",
  async (t) => {
    const calls: number[][] = [];
    let title = "New page";
    const api = {
      permissions: {
        request: async () => {
          Object.assign(api, { tabGroups: { update: async () => {} } });
          return true;
        },
      },
      tabs: {
        query: async () => [
          { id: 1, windowId: 1, title: "First" },
          { id: 2, windowId: 1, title },
        ],
        group: async ({ tabIds }: { tabIds: number[] }) => calls.push(tabIds),
      },
    };
    Object.defineProperty(globalThis, "browser", {
      value: api,
      configurable: true,
    });
    t.after(() => {
      Reflect.deleteProperty(globalThis, "browser");
    });
    const items: TabCandidate[] = ["First", "Second"].map((name, i) => ({
      key: String(i),
      title: name,
      tabId: i + 1,
      windowId: 1,
      selected: true,
      source: "windowOptIn",
    }));
    const candidates = new Map(items.map((item) => [item.key, item]));
    const groups: ProposedTabGroup[] = items.map((item) => ({
      id: item.key,
      keys: [item.key],
      name: item.title,
      color: "blue",
      enabled: true,
    }));
    NodeAssert.equal(
      (await applyConfirmedTabGroups(groups, candidates)).ok,
      false,
    );
    NodeAssert.equal(calls.length, 0);
    title = "Second";
    NodeAssert.equal(
      (await applyConfirmedTabGroups(groups, candidates)).ok,
      true,
    );
    NodeAssert.deepEqual(calls, [[1], [2]]);
  },
);
