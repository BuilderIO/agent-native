import { describe, expect, it } from "vitest";

import {
  isContentIndependentDesignQuery,
  shouldInvalidateDesignQueryForSync,
} from "./design-sync-invalidation";

const query = (name: string, args: unknown = { designId: "d1" }) => ({
  queryKey: ["action", name, args] as const,
});

const fileSave = {
  source: "action",
  key: "update-file",
  resourceType: "design",
  resourceId: "d1",
  requestSource: "tab-b",
};
const yjsUpdate = {
  source: "collab",
  requestSource: "tab-b",
  resourceType: "design",
  resourceId: "d1",
};
const agentUpdate = {
  source: "action",
  key: "update-file",
  resourceType: "design",
  resourceId: "d1",
  requestSource: "agent",
};

const DEPENDS_ON_CONTENT = [
  "get-design",
  "index-design-tokens",
  "list-source-files",
  "read-source-file",
  "list-design-components",
  "list-designs",
];
const UNRELATED = [
  "describe-models",
  "get-resource-access-status",
  "get-lab-states",
  "get-feature-flags",
  "get-agentkit-capabilities",
  "get-localization-preference",
  "get-native-shader-approvals",
  "get-nav-preferences",
  "get-user-profile",
  "get-view-settings",
  "list-design-native-assets",
  "list-localhost-connections",
  "get-localhost-write-consent-request",
  "get-visual-edit-pending",
  "list-resource-shares",
  "list-review-agent-requests",
  "list-review-comments",
  "read-brief-titles",
];

describe("design sync invalidation", () => {
  const contextHeartbeat = {
    source: "action",
    key: "register-native-render-context",
  };
  const contextLedger = {
    source: "app-state",
    key: "native-render-contexts-v1",
  };

  it("refreshes export contexts without refetching source for a registration heartbeat", () => {
    for (const events of [
      [contextHeartbeat],
      [contextLedger, contextHeartbeat],
    ]) {
      expect(
        shouldInvalidateDesignQueryForSync(
          query("get-native-render-contexts"),
          events,
        ),
      ).toBe(true);
      for (const name of [...DEPENDS_ON_CONTENT, ...UNRELATED, "get-shader"])
        expect(shouldInvalidateDesignQueryForSync(query(name), events)).toBe(
          false,
        );
    }
  });

  it("preserves collaborator file invalidation when a heartbeat shares the batch", () => {
    const events = [contextLedger, contextHeartbeat, fileSave, yjsUpdate];
    for (const name of [
      ...DEPENDS_ON_CONTENT,
      "get-native-render-contexts",
      "get-shader",
    ])
      expect(shouldInvalidateDesignQueryForSync(query(name), events)).toBe(
        true,
      );
    for (const name of UNRELATED)
      expect(shouldInvalidateDesignQueryForSync(query(name), events)).toBe(
        false,
      );
  });

  it("preserves broad invalidation for unknown, settings and approval changes beside a heartbeat", () => {
    for (const other of [
      { source: "action", key: "unknown-write" },
      { source: "settings", key: "active-org-id" },
      { source: "action", key: "edit-native-shader" },
    ]) {
      for (const name of [
        ...DEPENDS_ON_CONTENT,
        ...UNRELATED,
        "get-native-render-contexts",
        "get-shader",
      ])
        expect(
          shouldInvalidateDesignQueryForSync(query(name), [
            contextHeartbeat,
            contextLedger,
            other,
          ]),
        ).toBe(true);
    }
  });

  it("refreshes native shader approvals without a source-content change", () => {
    expect(
      shouldInvalidateDesignQueryForSync(
        query("get-shader", { source: { designId: "d1", fileId: "f1" } }),
        [
          {
            source: "app-state",
            key: "design-native-effect-approvals:d1",
            requestSource: "agent",
          },
          {
            source: "action",
            key: "edit-native-shader",
            requestSource: "agent",
          },
        ],
      ),
    ).toBe(true);
  });

  it("refetches what depends on a collaborator's file save and Yjs updates", () => {
    for (const name of DEPENDS_ON_CONTENT) {
      expect(
        shouldInvalidateDesignQueryForSync(query(name), [fileSave, yjsUpdate]),
      ).toBe(true);
      expect(shouldInvalidateDesignQueryForSync(query(name), [yjsUpdate])).toBe(
        true,
      );
    }
  });

  it("refreshes the component catalog after a component is created", () => {
    const componentCreate = {
      source: "action",
      key: "create-component",
      resourceType: "design",
      resourceId: "d1",
    };
    expect(
      shouldInvalidateDesignQueryForSync(query("list-design-components"), [
        componentCreate,
      ]),
    ).toBe(true);
    expect(
      shouldInvalidateDesignQueryForSync(query("get-resource-access-status"), [
        componentCreate,
      ]),
    ).toBe(false);
  });

  it("keeps an open source buffer refetching on agent and same-tab source writes", () => {
    expect(isContentIndependentDesignQuery("read-source-file")).toBe(false);
    expect(
      shouldInvalidateDesignQueryForSync(query("read-source-file"), [
        agentUpdate,
      ]),
    ).toBe(true);
  });

  it("leaves unrelated reads alone for a batch of design content only", () => {
    for (const name of [...UNRELATED, "get-native-render-contexts"]) {
      expect(
        shouldInvalidateDesignQueryForSync(query(name), [fileSave, yjsUpdate]),
      ).toBe(false);
    }
  });

  it("ignores app-state and awareness events when judging the batch", () => {
    const events = [
      fileSave,
      { source: "app-state", key: "design-selection" },
      { source: "awareness" },
    ];
    expect(
      shouldInvalidateDesignQueryForSync(query("get-lab-states"), events),
    ).toBe(false);
  });

  it("refetches everything once any event is not design content", () => {
    for (const other of [
      {
        source: "action",
        key: "create-review-comment",
        resourceType: "design",
      },
      { source: "action", key: "update-file" },
      { source: "action", key: "share-resource", resourceType: "design" },
      { source: "settings", key: "active-org-id" },
    ]) {
      for (const name of UNRELATED) {
        expect(
          shouldInvalidateDesignQueryForSync(query(name), [fileSave, other]),
        ).toBe(true);
      }
    }
  });

  it("keeps collab events without a valid design scope on the broad fallback", () => {
    for (const event of [
      { source: "collab", requestSource: "tab-b" },
      {
        source: "collab",
        requestSource: "tab-b",
        resourceType: "design",
        resourceId: "",
      },
      {
        source: "collab",
        requestSource: "tab-b",
        resourceType: "document",
        resourceId: "d1",
      },
    ]) {
      for (const name of UNRELATED) {
        expect(shouldInvalidateDesignQueryForSync(query(name), [event])).toBe(
          true,
        );
      }
    }
  });

  it("refetches version history when a design save may have checkpointed", () => {
    const versions = query("list-design-versions");
    expect(shouldInvalidateDesignQueryForSync(versions, [fileSave])).toBe(true);
    expect(
      shouldInvalidateDesignQueryForSync(versions, [
        { ...fileSave, requestSource: "agent" },
      ]),
    ).toBe(true);
    expect(
      shouldInvalidateDesignQueryForSync(versions, [
        { ...fileSave, requestSource: undefined },
      ]),
    ).toBe(true);
    expect(shouldInvalidateDesignQueryForSync(versions, [yjsUpdate])).toBe(
      false,
    );
  });

  it("never matches queries outside the action namespace", () => {
    expect(
      shouldInvalidateDesignQueryForSync({ queryKey: ["designs"] }, [fileSave]),
    ).toBe(false);
  });

  it("refetches only the spotlight read for spotlight actions", () => {
    const events = [
      {
        source: "action",
        key: "respond-design-spotlight",
        resourceType: "design",
        resourceId: "d1",
        requestSource: "tab-b",
      },
    ];
    expect(
      shouldInvalidateDesignQueryForSync(query("get-design-spotlight"), events),
    ).toBe(true);
    for (const name of ["get-design", "list-designs", "get-view-settings"]) {
      expect(shouldInvalidateDesignQueryForSync(query(name), events)).toBe(
        false,
      );
    }
  });
});
