import { describe, expect, it } from "vitest";

import {
  parseWorkspaceLinkApps,
  resolveWorkspaceLink,
  workspaceAppAddressProblem,
  type WorkspaceLinkApp,
  type WorkspaceLinkContext,
} from "./workspace-links.js";

interface DeployShape {
  name: string;
  dispatch: string;
  calendar: string;
}

const SHAPES: DeployShape[] = [
  {
    name: "A. local gateway",
    dispatch: "http://localhost:8080/dispatch",
    calendar: "http://localhost:8080/calendar",
  },
  {
    name: "B. hosted, one origin",
    dispatch: "https://agent-workspace.builder.io/dispatch",
    calendar: "https://agent-workspace.builder.io/calendar",
  },
  {
    name: "C. own subdomains",
    dispatch: "https://dispatch.agent-native.com",
    calendar: "https://calendar.agent-native.com",
  },
  {
    name: "D. Dispatch at root",
    dispatch: "https://example.com",
    calendar: "https://example.com/calendar",
  },
  {
    name: "E. mount prefix",
    dispatch: "https://example.com/tools/dispatch",
    calendar: "https://example.com/tools/calendar",
  },
];

function registry(shape: DeployShape): WorkspaceLinkApp[] {
  return [
    {
      id: "dispatch",
      path: new URL(shape.dispatch).pathname,
      url: shape.dispatch,
      homePath: "/home",
      isDispatch: true,
    },
    {
      id: "calendar",
      path: "/calendar",
      url: shape.calendar,
      homePath: "/home",
      isDispatch: false,
    },
  ];
}

function expectUrl(
  context: WorkspaceLinkContext,
  link: Parameters<typeof resolveWorkspaceLink>[1],
) {
  const result = resolveWorkspaceLink(context, link);
  if (!result.ok) throw new Error(`expected a url, got ${result.reason}`);
  return result.url;
}

describe("resolveWorkspaceLink deploy-shape matrix", () => {
  for (const shape of SHAPES) {
    describe(shape.name, () => {
      const context = { apps: registry(shape) };
      const dispatchBase = shape.dispatch.replace(/\/$/, "");

      it("app base is the app address", () => {
        expect(
          expectUrl(context, { kind: "app-base", appId: "calendar" }),
        ).toBe(shape.calendar);
      });

      it("app home appends homePath", () => {
        expect(
          expectUrl(context, { kind: "app-home", appId: "calendar" }),
        ).toBe(`${shape.calendar}/home`);
      });

      it("app MCP endpoint appends /mcp", () => {
        expect(expectUrl(context, { kind: "app-mcp", appId: "calendar" })).toBe(
          `${shape.calendar}/mcp`,
        );
      });

      it("app path joins an in-app path onto the app address", () => {
        const mount = new URL(shape.calendar).pathname.replace(/\/$/, "");
        expect(
          expectUrl(context, {
            kind: "app-path",
            appId: "calendar",
            path: "/events/42?view=week",
          }),
        ).toBe(`${shape.calendar}/events/42?view=week`);
        expect(
          expectUrl(context, {
            kind: "app-path",
            appId: "calendar",
            path: `${mount}/events/42`,
          }),
        ).toBe(`${shape.calendar}/events/42`);
        expect(
          expectUrl(context, {
            kind: "app-path",
            appId: "calendar",
            path: "/",
          }),
        ).toBe(shape.calendar);
      });

      it("Dispatch pages hang off the Dispatch address", () => {
        expect(
          expectUrl(context, { kind: "dispatch-page", page: "apps" }),
        ).toBe(`${dispatchBase}/apps`);
        expect(
          expectUrl(context, { kind: "dispatch-page", page: "overview" }),
        ).toBe(`${dispatchBase}/overview`);
      });

      it("Dispatch app page opens the app inside Dispatch", () => {
        expect(
          expectUrl(context, { kind: "dispatch-app-page", appId: "calendar" }),
        ).toBe(`${dispatchBase}/apps/calendar`);
      });

      it("Dispatch app page keeps the child path relative to the app mount", () => {
        const mount = new URL(shape.calendar).pathname.replace(/\/$/, "");
        const url = expectUrl(context, {
          kind: "dispatch-app-page",
          appId: "calendar",
          childPath: `${mount}/events/42?view=week`,
        });
        const parsed = new URL(url);
        expect(`${parsed.origin}${parsed.pathname}`).toBe(
          `${dispatchBase}/apps/calendar`,
        );
        expect(parsed.searchParams.get("__workspace_app_path")).toBe(
          "/events/42?view=week",
        );
      });
    });
  }

  describe("A. local gateway with no url and a fallback origin", () => {
    const apps: WorkspaceLinkApp[] = [
      { id: "dispatch", path: "/dispatch", isDispatch: true },
      { id: "calendar", path: "/calendar", homePath: "/home" },
    ];
    const context = { apps, fallbackOrigin: "http://localhost:8080" };

    it("builds the same links as when the gateway sends addresses", () => {
      expect(expectUrl(context, { kind: "app-base", appId: "calendar" })).toBe(
        "http://localhost:8080/calendar",
      );
      expect(expectUrl(context, { kind: "dispatch-page", page: "apps" })).toBe(
        "http://localhost:8080/dispatch/apps",
      );
      expect(
        expectUrl(context, { kind: "dispatch-app-page", appId: "calendar" }),
      ).toBe("http://localhost:8080/dispatch/apps/calendar");
    });

    it("builds root-relative links for a same-origin fallback", () => {
      const relative = { apps, fallbackOrigin: "same-origin" };
      expect(expectUrl(relative, { kind: "app-home", appId: "calendar" })).toBe(
        "/calendar/home",
      );
      expect(expectUrl(relative, { kind: "dispatch-page", page: "apps" })).toBe(
        "/dispatch/apps",
      );
    });
  });
});

describe("resolveWorkspaceLink failures", () => {
  const apps: WorkspaceLinkApp[] = [
    { id: "dispatch", path: "/dispatch", isDispatch: true },
    { id: "calendar", path: "/calendar" },
  ];

  it("reports a missing address instead of guessing one", () => {
    expect(
      resolveWorkspaceLink({ apps }, { kind: "app-base", appId: "calendar" }),
    ).toEqual({ ok: false, reason: "no-address", appId: "calendar" });
  });

  it("reports an unknown app", () => {
    expect(
      resolveWorkspaceLink(
        { apps, fallbackOrigin: "https://example.com" },
        { kind: "app-base", appId: "mail" },
      ),
    ).toEqual({ ok: false, reason: "unknown-app", appId: "mail" });
  });

  it("reports a registry without Dispatch", () => {
    expect(
      resolveWorkspaceLink(
        {
          apps: [{ id: "calendar", path: "/calendar" }],
          fallbackOrigin: "https://example.com",
        },
        { kind: "dispatch-page", page: "apps" },
      ),
    ).toEqual({ ok: false, reason: "no-dispatch" });
  });

  it("reports a non-http address", () => {
    expect(
      resolveWorkspaceLink(
        { apps: [{ id: "calendar", url: "javascript:alert(1)" }] },
        { kind: "app-base", appId: "calendar" },
      ),
    ).toEqual({ ok: false, reason: "invalid-address", appId: "calendar" });
  });

  it("reports an unsafe child path", () => {
    expect(
      resolveWorkspaceLink(
        { apps, fallbackOrigin: "https://example.com" },
        {
          kind: "dispatch-app-page",
          appId: "calendar",
          childPath: "//evil.example/x",
        },
      ),
    ).toEqual({ ok: false, reason: "invalid-child-path", appId: "calendar" });
  });

  it("treats a homePath of / as the app address", () => {
    expect(
      resolveWorkspaceLink(
        {
          apps: [
            { id: "calendar", url: "https://c.example.com", homePath: "/" },
          ],
        },
        { kind: "app-home", appId: "calendar" },
      ),
    ).toEqual({ ok: true, url: "https://c.example.com" });
  });
});

describe("workspaceAppAddressProblem", () => {
  it("accepts an absent url and a bare app address", () => {
    expect(workspaceAppAddressProblem({ id: "calendar" })).toBeNull();
    expect(
      workspaceAppAddressProblem({
        id: "calendar",
        url: "https://agent-workspace.builder.io/calendar",
      }),
    ).toBeNull();
    expect(
      workspaceAppAddressProblem({
        id: "dispatch",
        url: "https://agent-workspace.builder.io/dispatch",
      }),
    ).toBeNull();
  });

  it.each([
    [
      "a Dispatch app page",
      "https://agent-workspace.builder.io/dispatch/apps/calendar",
    ],
    ["a relative path", "/calendar"],
    ["a non-http scheme", "javascript:alert(1)"],
    ["a query", "https://agent-workspace.builder.io/calendar?x=1"],
    ["a trailing slash", "https://agent-workspace.builder.io/calendar/"],
  ])("rejects %s", (_label, url) => {
    expect(workspaceAppAddressProblem({ id: "calendar", url })).not.toBeNull();
  });
});

describe("parseWorkspaceLinkApps", () => {
  it("reads a { apps } payload and a bare array, skipping malformed rows", () => {
    const rows = [
      {
        id: "calendar",
        path: "/calendar",
        url: "https://w.example/calendar",
        homePath: "/home",
      },
      { id: "" },
      null,
      { id: "dispatch", path: "/dispatch", isDispatch: true },
    ];
    const expected = [
      {
        id: "calendar",
        path: "/calendar",
        url: "https://w.example/calendar",
        homePath: "/home",
      },
      {
        id: "dispatch",
        path: "/dispatch",
        url: null,
        homePath: null,
        isDispatch: true,
      },
    ];
    expect(parseWorkspaceLinkApps({ apps: rows })).toEqual(expected);
    expect(parseWorkspaceLinkApps(rows)).toEqual(expected);
    expect(parseWorkspaceLinkApps({ nope: true })).toEqual([]);
  });
});
