import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const resolveBuilderRequestAuthorizationMock = vi.hoisted(() => vi.fn());
const builderApiHost = vi.hoisted(() => ({
  value: "https://api.example.test",
}));

vi.mock("./builder-api-auth.js", () => ({
  resolveBuilderRequestAuthorization: resolveBuilderRequestAuthorizationMock,
}));

vi.mock("./builder-browser.js", () => ({
  getBuilderApiHost: () => builderApiHost.value,
  getBuilderAppHost: () => "https://builder.example.test",
}));

import {
  abortFusionBranchRun,
  archiveFusionBranch,
  createFusionBranch,
  createFusionPreviewBranch,
  createFusionProject,
  deleteFusionProject,
  getBuilderReferralInfo,
  getBuilderCreditUsage,
  getFusionDeploys,
  isFusionDevServerServing,
  mergeFusionBranch,
  mintFusionToolSession,
  pushFusionBranch,
  sendFusionBranchMessage,
} from "./fusion-app.js";
import { runWithRequestContext } from "./request-context.js";

describe("Fusion Builder authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    builderApiHost.value = "https://api.example.test";
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses OAuth without legacy API key fields", async () => {
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "<OAUTH_TOKEN_EXAMPLE>",
      authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>",
      source: "oauth",
      oauthScope: "user",
    });
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({}), { status: 200 }),
    );

    await pushFusionBranch({ projectId: "project-1", branchName: "main" });

    expect(resolveBuilderRequestAuthorizationMock).toHaveBeenCalledWith({
      requiredScope: "builder:projects:write",
    });
    const [input, init] = fetchMock.mock.calls[0]!;
    const url = new URL(String(input));
    expect(url.searchParams.has("apiKey")).toBe(false);
    expect(url.searchParams.has("userId")).toBe(false);
    expect(init).toMatchObject({
      method: "POST",
      headers: { Authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>" },
    });
  });

  // oracle-change: Studio calls use the owner's own key, not the removed service account
  it("sends the AN user id with the owner's Studio key", async () => {
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "studio-key",
      authorization: "Bearer studio-key",
      source: "legacy",
      legacyPublicKey: "space-1",
    });
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({}), { status: 200 }),
    );

    await runWithRequestContext(
      {
        anStudio: {
          owner: { email: "owner@example.com", orgId: "org1" },
          anUserId: "an_user_1",
          key: {
            privateKey: "studio-key",
            spaceId: "space-1",
            builderUserId: "builder-user-1",
          },
        },
      },
      () => pushFusionBranch({ projectId: "project-1", branchName: "main" }),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer studio-key",
          "x-agent-native-user-id": "an_user_1",
        }),
      }),
    );
  });

  it("uses the project read scope for deploy listing", async () => {
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "<OAUTH_TOKEN_EXAMPLE>",
      authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>",
      source: "oauth",
      oauthScope: "user",
    });
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ deploys: [] }), { status: 200 }),
    );

    await expect(getFusionDeploys({ projectId: "project-1" })).resolves.toEqual(
      [],
    );

    expect(resolveBuilderRequestAuthorizationMock).toHaveBeenCalledWith({
      requiredScope: "builder:projects:read",
    });
  });

  it("uses legacy public-key fields when available", async () => {
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "bpk-example",
      authorization: "Bearer bpk-example",
      source: "legacy",
      legacyPublicKey: "public-key",
      userId: "user-1",
    });
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({}), { status: 200 }),
    );

    await pushFusionBranch({ projectId: "project-1", branchName: "main" });

    const [input, init] = fetchMock.mock.calls[0]!;
    const url = new URL(String(input));
    expect(url.searchParams.get("apiKey")).toBe("public-key");
    expect(url.searchParams.get("userId")).toBe("user-1");
    expect(init).toMatchObject({
      method: "POST",
      headers: { Authorization: "Bearer bpk-example" },
    });
  });

  it("reads validated Builder credit allowance with the AI invoke scope", async () => {
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "<OAUTH_TOKEN_EXAMPLE>",
      authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>",
      source: "oauth",
    });
    vi.mocked(fetch).mockResolvedValue(
      new Response(
        JSON.stringify({
          plan: "paid",
          balance: 45,
          quota: { period: "monthly", limit: 100, used: 75, remaining: 25 },
        }),
        { status: 200 },
      ),
    );

    await expect(getBuilderCreditUsage()).resolves.toEqual({
      plan: "paid",
      balance: 45,
      quota: { period: "monthly", limit: 100, used: 75, remaining: 25 },
    });
    expect(resolveBuilderRequestAuthorizationMock).toHaveBeenCalledWith({
      requiredScope: "builder:ai:invoke",
    });
    const [input, init] = vi.mocked(fetch).mock.calls[0]!;
    expect(new URL(String(input)).pathname).toBe(
      "/agent-native/credits/v1/usage",
    );
    expect(init?.headers).toMatchObject({
      Authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>",
    });
  });

  it("reports inconsistent Builder credit quota totals as unavailable", async () => {
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "<OAUTH_TOKEN_EXAMPLE>",
      authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>",
      source: "oauth",
    });
    vi.mocked(fetch).mockResolvedValue(
      new Response(
        JSON.stringify({
          plan: "paid",
          balance: 45,
          quota: { period: "monthly", limit: 500, used: 0, remaining: 1 },
        }),
        { status: 200 },
      ),
    );

    await expect(getBuilderCreditUsage()).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "builder_credit_usage_unavailable",
      statusCode: 502,
      details: { upstreamStatus: 200 },
    });
  });

  it("reports malformed Builder credit responses as unavailable", async () => {
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "<OAUTH_TOKEN_EXAMPLE>",
      authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>",
      source: "oauth",
    });
    vi.mocked(fetch).mockResolvedValue(
      new Response("not json", { status: 200 }),
    );

    await expect(getBuilderCreditUsage()).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "builder_credit_usage_unavailable",
      statusCode: 502,
      details: { upstreamStatus: 200 },
    });
  });

  it.each([
    [500, 503],
    [429, 503],
    [404, 409],
  ])(
    "reports a Builder credit service %i as a typed upstream outage (%i)",
    async (upstreamStatus, statusCode) => {
      resolveBuilderRequestAuthorizationMock.mockResolvedValue({
        token: "<OAUTH_TOKEN_EXAMPLE>",
        authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>",
        source: "oauth",
      });
      vi.mocked(fetch).mockResolvedValue(
        new Response("upstream failed", { status: upstreamStatus }),
      );

      await expect(getBuilderCreditUsage()).rejects.toMatchObject({
        actionContractError: true,
        errorCode: "builder_credit_usage_unavailable",
        statusCode,
        details: { upstreamStatus },
      });
    },
  );

  it("does not type a misconfigured Builder host as a credit service outage", async () => {
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "<OAUTH_TOKEN_EXAMPLE>",
      authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>",
      source: "oauth",
    });
    builderApiHost.value = "not a url";

    await expect(getBuilderCreditUsage()).rejects.toBeInstanceOf(TypeError);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("reports an unreachable Builder credit service as unavailable", async () => {
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "<OAUTH_TOKEN_EXAMPLE>",
      authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>",
      source: "oauth",
    });
    vi.mocked(fetch).mockRejectedValue(new TypeError("fetch failed"));

    await expect(getBuilderCreditUsage()).rejects.toMatchObject({
      errorCode: "builder_credit_usage_unavailable",
      statusCode: 503,
    });
  });

  it("reads the Builder referral link and totals with the AI invoke scope", async () => {
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "<OAUTH_TOKEN_EXAMPLE>",
      authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>",
      source: "oauth",
    });
    vi.mocked(fetch).mockResolvedValue(
      new Response(
        JSON.stringify({
          eligible: true,
          inviteUrl: `https://builder.io/signup?fus_ref=${"a".repeat(32)}`,
          creditsPerReferral: 200,
          completedReferrals: 2,
          pendingReferrals: 1,
          creditsEarned: 400,
        }),
        { status: 200 },
      ),
    );

    await expect(getBuilderReferralInfo()).resolves.toMatchObject({
      eligible: true,
      creditsPerReferral: 200,
      completedReferrals: 2,
      pendingReferrals: 1,
      creditsEarned: 400,
    });
    expect(resolveBuilderRequestAuthorizationMock).toHaveBeenCalledWith({
      requiredScope: "builder:ai:invoke",
    });
    const [input, init] = vi.mocked(fetch).mock.calls[0]!;
    expect(new URL(String(input)).pathname).toBe(
      "/agent-native/credits/v1/referrals",
    );
    expect(init?.headers).toMatchObject({
      Authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>",
    });
  });

  it("rejects invite URLs outside the canonical Builder signup route", async () => {
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "<OAUTH_TOKEN_EXAMPLE>",
      authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>",
      source: "oauth",
    });
    vi.mocked(fetch).mockResolvedValue(
      new Response(
        JSON.stringify({
          eligible: true,
          inviteUrl: `https://example.test/signup?fus_ref=${"a".repeat(32)}`,
          creditsPerReferral: 200,
          completedReferrals: 0,
          pendingReferrals: 0,
          creditsEarned: 0,
        }),
        { status: 200 },
      ),
    );

    await expect(getBuilderReferralInfo()).rejects.toThrow();
  });

  it("rejects an invalid credit balance instead of rendering a fake zero", async () => {
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "<OAUTH_TOKEN_EXAMPLE>",
      authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>",
      source: "oauth",
    });
    vi.mocked(fetch).mockResolvedValue(
      new Response(
        JSON.stringify({
          plan: "paid",
          balance: null,
          quota: { period: "monthly", limit: 100, used: 0, remaining: 100 },
        }),
        { status: 200 },
      ),
    );

    await expect(getBuilderCreditUsage()).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "builder_credit_usage_unavailable",
      statusCode: 502,
      details: { upstreamStatus: 200 },
    });
  });
});

describe("mintFusionToolSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("refuses a private-key connection before calling Builder", async () => {
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "bpk-example",
      authorization: "Bearer bpk-example",
      source: "legacy",
      legacyPublicKey: "public-key",
      userId: "user-1",
    });

    await expect(
      mintFusionToolSession({ projectId: "project-1", branchName: "b" }),
    ).rejects.toThrow("Sign in to Builder.io");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("returns the ready session minted over OAuth", async () => {
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "<OAUTH_TOKEN_EXAMPLE>",
      authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>",
      source: "oauth",
      oauthScope: "user",
    });
    const session = {
      status: "ready",
      socketUrl: "wss://container.example.test/tools",
      token: "<TOOL_TOKEN_EXAMPLE>",
      expiresAt: "2026-12-17T15:15:00.000Z",
    };
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify(session), { status: 200 }),
    );

    await expect(
      mintFusionToolSession({ projectId: "project-1", branchName: "b" }),
    ).resolves.toEqual(session);
    const [input, init] = vi.mocked(fetch).mock.calls[0] ?? [];
    expect(new URL(String(input)).pathname).toBe(
      "/projects/branch/tool-session",
    );
    expect(JSON.parse(String(init?.body))).toEqual({
      projectId: "project-1",
      branchName: "b",
    });
  });
});

describe("sendFusionBranchMessage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "<OAUTH_TOKEN_EXAMPLE>",
      authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>",
      source: "oauth",
      oauthScope: "user",
    });
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const streamOf = (...events: Record<string, unknown>[]) =>
    new Response(
      [
        { type: "sending-message" },
        ...events.map((event) => ({ type: "ai", event })),
      ]
        .map((line) => JSON.stringify(line))
        .join("\n"),
      { status: 200 },
    );

  it("finishes on a turn that ended the run", async () => {
    vi.mocked(fetch).mockResolvedValue(
      streamOf(
        { type: "done", autoContinue: true, actions: [] },
        { type: "done", autoContinue: true, stopReason: "max_tokens" },
        {
          type: "done",
          autoContinue: false,
          actions: [{ type: "text", content: "Updated the header." }],
        },
      ),
    );

    await expect(
      sendFusionBranchMessage({
        projectId: "project-1",
        branchName: "main",
        prompt: "Make the header blue",
        fireAndForget: false,
      }),
    ).resolves.toEqual({
      sent: true,
      completed: true,
      response: "Updated the header.",
    });
  });

  it("is unconfirmed when the stream ends on a turn the agent continues", async () => {
    vi.mocked(fetch).mockResolvedValue(
      streamOf({ type: "done", autoContinue: true, actions: [] }),
    );

    await expect(
      sendFusionBranchMessage({
        projectId: "project-1",
        branchName: "main",
        prompt: "Make the header blue",
        fireAndForget: false,
      }),
    ).resolves.toMatchObject({ sent: true, unconfirmed: true });
  });

  it("is unconfirmed, not unsent, when the connection drops after sending", async () => {
    let pulls = 0;
    vi.mocked(fetch).mockResolvedValue(
      new Response(
        new ReadableStream({
          pull(controller) {
            if (pulls++) return controller.error(new Error("terminated"));
            controller.enqueue(
              new TextEncoder().encode('{"type":"sending-message"}\n'),
            );
          },
        }),
        { status: 200 },
      ),
    );

    await expect(
      sendFusionBranchMessage({
        projectId: "project-1",
        branchName: "main",
        prompt: "Make the header blue",
        fireAndForget: false,
      }),
    ).resolves.toEqual({ sent: true, unconfirmed: true, error: "terminated" });
  });

  it("is sent when a fire-and-forget connection drops after sending", async () => {
    let pulls = 0;
    vi.mocked(fetch).mockResolvedValue(
      new Response(
        new ReadableStream({
          pull(controller) {
            if (pulls++) return controller.error(new Error("terminated"));
            controller.enqueue(
              new TextEncoder().encode('{"type":"sending-message"}\n'),
            );
          },
        }),
        { status: 200 },
      ),
    );

    await expect(
      sendFusionBranchMessage({
        projectId: "project-1",
        branchName: "main",
        prompt: "Make the header blue",
        fireAndForget: true,
      }),
    ).resolves.toEqual({ sent: true });
  });

  it("is unsent when the connection fails before sending", async () => {
    vi.mocked(fetch).mockRejectedValue(new Error("ECONNREFUSED"));

    await expect(
      sendFusionBranchMessage({
        projectId: "project-1",
        branchName: "main",
        prompt: "Make the header blue",
        fireAndForget: false,
      }),
    ).resolves.toEqual({
      sent: false,
      error: "ECONNREFUSED",
      errorCode: "builder_unreachable",
    });
  });
});

describe("isFusionDevServerServing", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("asks the branch's launch server whether the dev server serves", async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(
        JSON.stringify({ state: "active-session", httpServerState: "ok-2xx" }),
      ),
    );

    await expect(
      isFusionDevServerServing("https://project-1-main.example.test/"),
    ).resolves.toBe(true);
    expect(String(vi.mocked(fetch).mock.calls[0]![0])).toBe(
      "https://project-1-main.example.test/_builder.io/api/status-v2",
    );
  });

  it("is not serving while the container is up but the dev server is not", async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(
        JSON.stringify({ state: "init-running", httpServerState: "pending" }),
      ),
    );

    await expect(
      isFusionDevServerServing("https://project-1-main.example.test"),
    ).resolves.toBe(false);
  });

  it("is not serving when the launch server does not answer", async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError("fetch failed"));

    await expect(
      isFusionDevServerServing("https://project-1-main.example.test"),
    ).resolves.toBe(false);
  });
});

function fetchCall(index: number): Parameters<typeof fetch> {
  const call = vi.mocked(fetch).mock.calls.at(index);
  if (!call) throw new Error(`fetch call ${index} was not made`);
  return call;
}

describe("mergeFusionBranch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "<OAUTH_TOKEN_EXAMPLE>",
      authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>",
      source: "oauth",
      oauthScope: "user",
    });
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const json = (body: unknown) =>
    new Response(JSON.stringify(body), { status: 200 });

  it("opens a pull request from the branch's git name, then merges it with a merge commit", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        json({ branch: { id: "b1", gitAiBranch: "dev-git" } }),
      )
      .mockResolvedValueOnce(json({ prNumber: 7 }))
      .mockResolvedValueOnce(json({ merged: true }));

    await expect(
      mergeFusionBranch({ projectId: "p", branchName: "dev", title: "t" }),
    ).resolves.toEqual({ prNumber: 7 });

    const [, prInit] = vi.mocked(fetch).mock.calls[1];
    expect(JSON.parse(String(prInit?.body))).toMatchObject({
      head: "dev-git",
      base: "main",
    });
    const [, mergeInit] = vi.mocked(fetch).mock.calls[2];
    expect(JSON.parse(String(mergeInit?.body))).toEqual({
      projectId: "p",
      prNumber: 7,
      mergeMethod: "merge",
    });
  });

  it("fails when Fusion answers 200 but did not merge", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(json({ branch: { id: "b1" } }))
      .mockResolvedValueOnce(json({ prNumber: 7 }))
      .mockResolvedValueOnce(json({ merged: false, message: "Conflicts" }));

    await expect(
      mergeFusionBranch({ projectId: "p", branchName: "dev", title: "t" }),
    ).rejects.toThrow("Conflicts");
  });
});

describe("Fusion project and draft lifecycle", () => {
  const json = (body: unknown) =>
    new Response(JSON.stringify(body), { status: 200 });
  const ndjson = (...chunks: unknown[]) =>
    new Response(chunks.map((c) => JSON.stringify(c)).join("\n") + "\n", {
      status: 200,
    });

  beforeEach(() => {
    vi.clearAllMocks();
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "<OAUTH_TOKEN_EXAMPLE>",
      authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>",
      source: "oauth",
      oauthScope: "user",
    });
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("creates a project from the starter without a first message and returns its first draft", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      json({
        project: { id: "p1" },
        branch: { id: "b1", name: "development" },
      }),
    );

    await expect(createFusionProject({ name: "App" })).resolves.toEqual({
      projectId: "p1",
      branchName: "development",
      branchId: "b1",
    });

    const [input, init] = fetchCall(0);
    expect(new URL(String(input)).pathname).toBe("/projects/create");
    expect(JSON.parse(String(init?.body))).toEqual({
      source: { kind: "template", templateId: "agent-native-starter" },
      name: "App",
    });
  });

  it("creates a draft from main and resolves its id by name", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        ndjson(
          { type: "creating-branch", branchName: "x" },
          { type: "branch-created", branchName: "draft-2" },
        ),
      )
      .mockResolvedValueOnce(json({ branch: { id: "b2" } }));

    await expect(createFusionBranch({ projectId: "p1" })).resolves.toEqual({
      projectId: "p1",
      branchName: "draft-2",
      branchId: "b2",
    });

    const [, init] = fetchCall(0);
    expect(JSON.parse(String(init?.body))).toMatchObject({
      projectId: "p1",
      checkoutBranch: "main",
    });
    expect(new URL(String(fetchCall(1)[0])).pathname).toBe(
      "/projects/p1/branches/draft-2",
    );
  });

  it("pins a hidden copy to a commit of the given branch", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        ndjson({ type: "branch-created", branchName: "preview-1" }),
      )
      .mockResolvedValueOnce(json({ branch: { id: "b3" } }));

    await createFusionBranch({
      projectId: "p1",
      checkoutBranch: "draft-2",
      checkoutCommit: "a".repeat(40),
      hidden: true,
    });

    expect(JSON.parse(String(fetchCall(0)[1]?.body))).toMatchObject({
      checkoutBranch: "draft-2",
      checkoutCommit: "a".repeat(40),
      hidden: true,
    });
  });

  describe("createFusionPreviewBranch", () => {
    const draft = { projectId: "p1", branchName: "draft-2" };
    const sha = "a".repeat(40);
    const draftBranch = () =>
      json({
        branch: { id: "b2", gitAiBranch: "draft-git", lastCommitHash: sha },
      });
    const created = () =>
      ndjson({ type: "branch-created", branchName: "preview-1" });

    it("freezes the draft's pushed commit on a hidden copy", async () => {
      vi.mocked(fetch)
        .mockResolvedValueOnce(json({ success: true }))
        .mockResolvedValueOnce(draftBranch())
        .mockResolvedValueOnce(created())
        .mockResolvedValueOnce(
          json({ branch: { id: "b3", lastCommitHash: sha } }),
        )
        .mockResolvedValueOnce(
          json({ branch: { id: "b3", lastCommitHash: sha } }),
        );

      await expect(
        createFusionPreviewBranch(draft, { createdVia: "design-preview" }),
      ).resolves.toMatchObject({ branchId: "b3", commit: sha });
      expect(JSON.parse(String(fetchCall(2)[1]?.body))).toMatchObject({
        checkoutBranch: "draft-git",
        checkoutCommit: sha,
        hidden: true,
        metadata: { createdVia: "design-preview" },
      });
    });

    it("refuses when the draft could not be saved", async () => {
      vi.mocked(fetch).mockResolvedValueOnce(
        json({ success: false, reason: "container not ready" }),
      );
      await expect(createFusionPreviewBranch(draft, {})).rejects.toThrow(
        "container not ready",
      );
    });

    it("refuses a copy that landed on another commit", async () => {
      vi.mocked(fetch)
        .mockResolvedValueOnce(json({ success: true }))
        .mockResolvedValueOnce(draftBranch())
        .mockResolvedValueOnce(created())
        .mockResolvedValueOnce(json({ branch: { id: "b3" } }))
        .mockResolvedValueOnce(
          json({ branch: { id: "b3", lastCommitHash: "b".repeat(40) } }),
        );
      await expect(createFusionPreviewBranch(draft, {})).rejects.toThrow(
        "not at the commit",
      );
    });
  });

  it("fails a draft create that streams an error or never confirms the branch", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      ndjson({ type: "error", error: "no capacity" }),
    );
    await expect(createFusionBranch({ projectId: "p1" })).rejects.toThrow(
      "no capacity",
    );

    vi.mocked(fetch).mockResolvedValueOnce(
      ndjson({ type: "creating-branch", branchName: "x" }),
    );
    await expect(createFusionBranch({ projectId: "p1" })).rejects.toThrow(
      "draft branch name",
    );
  });

  it("archives a branch by id and deletes a project by id", async () => {
    vi.mocked(fetch).mockImplementation(async () => json({}));

    await archiveFusionBranch("b1");
    await deleteFusionProject("p1");

    const [archiveUrl, archiveInit] = fetchCall(0);
    expect(new URL(String(archiveUrl)).pathname).toBe(
      "/projects/branches/b1/archive",
    );
    expect(archiveInit?.method).toBe("PUT");
    const [deleteUrl, deleteInit] = fetchCall(1);
    expect(new URL(String(deleteUrl)).pathname).toBe("/projects");
    expect(deleteInit?.method).toBe("DELETE");
    expect(JSON.parse(String(deleteInit?.body))).toEqual({ projectId: "p1" });
  });
});

describe("abortFusionBranchRun", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resolveBuilderRequestAuthorizationMock.mockResolvedValue({
      token: "<OAUTH_TOKEN_EXAMPLE>",
      authorization: "Bearer <OAUTH_TOKEN_EXAMPLE>",
      source: "oauth",
      oauthScope: "user",
    });
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reports whether a turn was stopped and why not", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ aborted: true }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            aborted: false,
            reason: "Container is not running",
          }),
          { status: 200 },
        ),
      );
    const ref = { projectId: "p", branchName: "dev" };
    await expect(abortFusionBranchRun(ref)).resolves.toEqual({ aborted: true });
    await expect(abortFusionBranchRun(ref)).resolves.toEqual({
      aborted: false,
      reason: "Container is not running",
    });
    expect(String(fetchCall(0)[0])).toContain("/projects/branch/abort");
  });

  it("throws when Fusion refuses", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response("{}", { status: 500 }));
    await expect(
      abortFusionBranchRun({ projectId: "p", branchName: "dev" }),
    ).rejects.toThrow();
  });
});
