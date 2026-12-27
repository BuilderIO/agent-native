// @vitest-environment happy-dom
// oracle-change(templates/clips/actions/request-recording-access.test.ts): Clips' own request action is gone; requests go through the framework's request-resource-access, covered by Core's tests and the shared-screen tests below.
// oracle-change(templates/clips/actions/approve-recording-access-request.test.ts): Clips' own approval action is gone; approval goes through the framework's approval page and action, covered by Core's and Toolkit's tests.
// oracle-change(templates/clips/app/lib/missing-share-retry.test.ts): The share page no longer polls the share API after a missing-record 404; these rendering tests of the unavailable state replace the deleted polling-helper tests.
import { SSR_MAX_AGE_HEADER } from "@agent-native/core/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  loaderData: {} as Record<string, unknown>,
  sessionStatus: "unauthenticated" as
    | "unauthenticated"
    | "loading"
    | "authenticated",
  session: null as null | { email: string },
  recordingRows: [] as Record<string, unknown>[],
  hostChat: null as string | null,
  gateStatus: undefined as
    | undefined
    | { state: string; role?: string; canRequest?: boolean },
  gateTargets: [] as string[],
  onAccessGranted: undefined as undefined | (() => void),
  gateRefetch: vi.fn(),
  restoreRecording: vi.fn(),
  resetRestore: vi.fn(),
}));

vi.mock("react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router")>()),
  useLoaderData: () => mocks.loaderData,
}));

vi.mock("@agent-native/core/client/hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/hooks")>()),
  useSession: () => ({
    session: mocks.session,
    isLoading: mocks.sessionStatus === "loading",
    status: mocks.sessionStatus,
    error: null,
    retry: () => {},
  }),
  useActionMutation: () => ({
    isPending: false,
    isSuccess: false,
    mutate: vi.fn(),
    mutateAsync: mocks.restoreRecording,
    reset: mocks.resetRestore,
  }),
}));

vi.mock("@agent-native/core/client/sharing", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/sharing")
  >()),
  useResourceAccessGate: (options: {
    resourceType: string;
    resourceId: string;
    onAccessGranted?: () => void;
  }) => {
    mocks.gateTargets.push(`${options.resourceType}:${options.resourceId}`);
    mocks.onAccessGranted = options.onAccessGranted;
    return {
      status: mocks.gateStatus,
      isLoading: !mocks.gateStatus,
      isError: false,
      refetch: mocks.gateRefetch,
      requestAccess: vi.fn(),
      isRequesting: false,
      requestError: null,
    };
  },
}));

vi.mock("@agent-native/core/client/i18n", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/client/i18n")>()),
  useT: () => (key: string) => key,
}));

vi.mock("@agent-native/core/client/host-chat", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/host-chat")
  >()),
  useHostChat: () => mocks.hostChat,
}));

vi.mock("@agent-native/core/client/analytics", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/analytics")
  >()),
  trackEvent: vi.fn(),
}));

vi.mock("../../server/db", () => ({
  getDb: () => ({
    select: () => ({
      from: () => ({
        where: () => ({
          limit: () => Promise.resolve(mocks.recordingRows),
        }),
      }),
    }),
  }),
  schema: { recordings: {}, organizationSettings: {} },
}));

vi.mock("@agent-native/core/server", () => ({
  getRequestUserEmail: () => null,
  verifyScopedAgentAccessToken: () => ({ ok: false }),
}));

vi.mock("@agent-native/core/sharing", () => ({
  resolveAccess: () => Promise.resolve(null),
}));

import { TooltipProvider } from "@/components/ui/tooltip";

import ShareRoute, {
  loader,
  meta,
  panelWhenCommentsOff,
} from "./share.$shareId";

const SHARE_ID = "clip-1";

const trashedPublicClip = {
  id: SHARE_ID,
  title: "Retired demo",
  description: "",
  ownerInitial: "A",
  brandLogoUrl: null,
  thumbnailUrl: null,
  animatedThumbnailUrl: null,
  updatedAt: "2026-10-24T12:00:00.000Z",
  visibility: "public",
  status: "ready",
  hasPassword: false,
  archivedAt: null,
  trashedAt: "2026-10-24T12:00:00.000Z",
  isLoomEmbedBacked: false,
};

function loaderData(overrides: Record<string, unknown>) {
  return {
    recording: null,
    agentContextUrl: null,
    origin: "http://localhost:3000",
    shareUrl: null,
    ...overrides,
  };
}

describe("panelWhenCommentsOff", () => {
  it("sends a screenshot viewer to the Agent tab in a browser", () => {
    expect(panelWhenCommentsOff("comments", true, false)).toBe("agent");
  });

  it("keeps a screenshot viewer off the hidden Agent tab in the Desktop host", () => {
    expect(panelWhenCommentsOff("comments", true, true)).toBe("comments");
  });

  it("sends a video viewer to the transcript either way", () => {
    expect(panelWhenCommentsOff("comments", false, false)).toBe("transcript");
    expect(panelWhenCommentsOff("comments", false, true)).toBe("transcript");
  });

  it("leaves a viewer who already picked another tab where they are", () => {
    expect(panelWhenCommentsOff("transcript", true, false)).toBe("transcript");
  });
});

describe("share page side panel tabs", () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;

  const readyRecording = {
    ...trashedPublicClip,
    trashedAt: null,
    kind: "video",
    videoUrl: "https://example.test/clip.mp4",
    imageUrl: null,
    enableComments: true,
    enableReactions: false,
    commentAccessToken: null,
    mediaAccessToken: null,
  };
  const screenshot = {
    ...readyRecording,
    kind: "image",
    videoUrl: null,
    imageUrl: "https://example.test/shot.png",
  };

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.sessionStatus = "unauthenticated";
    mocks.session = null;
    mocks.hostChat = null;
    mocks.gateStatus = undefined;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    queryClient = new QueryClient();
  });

  afterEach(() => {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
    mocks.hostChat = null;
    vi.unstubAllGlobals();
  });

  async function renderRecording(recording: Record<string, unknown>) {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              recording,
              comments: [],
              reactions: [],
              chapters: [],
              transcript: null,
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
      ),
    );
    mocks.loaderData = loaderData({ recording });
    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <TooltipProvider>
            <MemoryRouter initialEntries={[`/share/${SHARE_ID}`]}>
              <Routes>
                <Route path="/share/:shareId" element={<ShareRoute />} />
              </Routes>
            </MemoryRouter>
          </TooltipProvider>
        </QueryClientProvider>,
      );
    });
    await vi.waitFor(() =>
      expect(container.querySelector("h1")?.textContent).toBe(recording.title),
    );
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
  }

  function sidePanelTabs() {
    return {
      panel: container.querySelector("[data-recording-side-panel]") !== null,
      tabs: Array.from(container.querySelectorAll('[role="tab"]')).map(
        (tab) => tab.textContent,
      ),
    };
  }

  it("keeps Comments, Transcript and Agent for a video in a browser", async () => {
    await renderRecording(readyRecording);

    expect(sidePanelTabs()).toEqual({
      panel: true,
      tabs: ["sharePage.comments", "sharePage.transcript", "sharePage.agent"],
    });
  });

  it("omits the whole side panel for a screenshot with comments off in the Desktop host", async () => {
    mocks.hostChat = "desktop";
    await renderRecording({ ...screenshot, enableComments: false });

    expect(sidePanelTabs()).toEqual({ panel: false, tabs: [] });
  });

  it("keeps the side panel for a screenshot with comments off in a browser", async () => {
    await renderRecording({ ...screenshot, enableComments: false });

    expect(sidePanelTabs()).toEqual({
      panel: true,
      tabs: ["sharePage.agent"],
    });
  });

  it("keeps Comments for a screenshot with comments on in the Desktop host", async () => {
    mocks.hostChat = "desktop";
    await renderRecording(screenshot);

    expect(sidePanelTabs()).toEqual({
      panel: true,
      tabs: ["sharePage.comments"],
    });
  });
});

describe("share page when the public recording read answers Not found", () => {
  let container: HTMLDivElement;
  let root: Root;
  let queryClient: QueryClient;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    mocks.sessionStatus = "unauthenticated";
    mocks.session = null;
    mocks.gateStatus = undefined;
    mocks.gateTargets = [];
    mocks.onAccessGranted = undefined;
    mocks.gateRefetch.mockReset();
    mocks.restoreRecording.mockReset();
    mocks.resetRestore.mockReset();
    fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ error: "Not found" }), {
          status: 404,
          headers: { "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    queryClient = new QueryClient();
  });

  afterEach(() => {
    act(() => root.unmount());
    queryClient.clear();
    container.remove();
    vi.unstubAllGlobals();
  });

  function render() {
    act(() => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={[`/share/${SHARE_ID}`]}>
            <Routes>
              <Route path="/share/:shareId" element={<ShareRoute />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>,
      );
    });
  }

  function signIn() {
    mocks.sessionStatus = "authenticated";
    mocks.session = { email: "viewer@example.com" };
  }

  function buttonNamed(name: string) {
    return Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === name,
    );
  }

  function publicRecordingReads() {
    return fetchMock.mock.calls.filter(([url]) =>
      String(url).includes("/api/public-recording"),
    ).length;
  }

  function pageState() {
    return {
      heading: container.querySelector("h1")?.textContent ?? null,
      accessState:
        container
          .querySelector("[data-access-state]")
          ?.getAttribute("data-access-state") ?? null,
      loadingPlaceholder: container.querySelector(".skeleton-shimmer") !== null,
      publicRecordingReads: publicRecordingReads(),
    };
  }

  async function settle(ms: number) {
    await act(() => new Promise((resolve) => setTimeout(resolve, ms)));
  }

  // oracle-change: an unreadable link shows the framework's shared access screen instead of Clips' own unavailable and private-clip screens.
  it.each([
    ["a trashed clip", { recording: trashedPublicClip }],
    ["a missing clip", {}],
  ])(
    "shows the missing-clip screen at once for %s",
    async (_label, overrides) => {
      mocks.gateStatus = { state: "missing" };
      mocks.loaderData = loaderData(overrides);
      render();

      expect(pageState()).toMatchObject({
        heading: null,
        loadingPlaceholder: true,
      });

      await vi.waitFor(() => expect(publicRecordingReads()).toBe(1));
      await settle(400);

      expect(pageState()).toEqual({
        heading: "sharePage.clipMissing",
        accessState: "missing",
        loadingPlaceholder: false,
        publicRecordingReads: 1,
      });
      expect(mocks.gateTargets).toContain(`recording:${SHARE_ID}`);
    },
  );

  it("asks a signed-out visitor to sign in to request access to a private clip", async () => {
    mocks.gateStatus = { state: "signed-out" };
    mocks.loaderData = loaderData({ accessDeniedStatus: 401 });
    render();

    await vi.waitFor(() => expect(publicRecordingReads()).toBe(1));
    await settle(400);

    expect(pageState()).toEqual({
      heading: "agentChat.accessGate.signedOutTitle",
      accessState: "signed-out",
      loadingPlaceholder: false,
      publicRecordingReads: 1,
    });
    expect(container.textContent).toContain(
      "agentChat.accessGate.signedOutRequestDescription",
    );
    expect(container.querySelector("input")).toBeNull();
  });

  it("offers Request access to a signed-in viewer without access", async () => {
    signIn();
    mocks.gateStatus = { state: "denied", canRequest: true };
    mocks.loaderData = loaderData({ accessDeniedStatus: 403 });
    render();

    await vi.waitFor(() => expect(publicRecordingReads()).toBe(1));
    await settle(400);

    expect(pageState()).toMatchObject({
      heading: "sharePage.clipNoAccess",
      accessState: "denied",
      loadingPlaceholder: false,
    });
    expect(
      Array.from(container.querySelectorAll("button")).map(
        (button) => button.textContent,
      ),
    ).toContain("agentChat.accessGate.requestAccess");
    expect(container.textContent).toContain("agentChat.accessGate.signedInAs");
  });

  it("reads the clip again once access arrives, then says it's unavailable if it still can't load", async () => {
    signIn();
    mocks.gateStatus = { state: "denied", canRequest: true };
    mocks.loaderData = loaderData({ accessDeniedStatus: 403 });
    render();

    await vi.waitFor(() => expect(publicRecordingReads()).toBe(1));
    await settle(400);

    mocks.gateStatus = { state: "allowed", role: "viewer" };
    act(() => mocks.onAccessGranted?.());

    await vi.waitFor(() => expect(publicRecordingReads()).toBe(2));
    await settle(400);

    expect(pageState()).toMatchObject({
      heading: "sharePage.clipUnavailable",
      accessState: null,
      publicRecordingReads: 2,
    });
  });

  it("offers Restore on a trashed clip to an editor who could open it", async () => {
    signIn();
    mocks.gateStatus = { state: "trashed", role: "editor" };
    mocks.loaderData = loaderData({});
    render();

    await vi.waitFor(() => expect(publicRecordingReads()).toBe(1));
    await settle(400);

    expect(pageState()).toMatchObject({
      heading: "sharePage.clipInTrash",
      accessState: "trashed",
    });
    expect(
      Array.from(container.querySelectorAll("button")).map(
        (button) => button.textContent,
      ),
    ).toContain("trashRoute.restore");
  });

  it("restores the clip, checks access again, then clears the restore", async () => {
    signIn();
    mocks.gateStatus = { state: "trashed", role: "editor" };
    mocks.restoreRecording.mockResolvedValue({ status: "restored" });
    mocks.loaderData = loaderData({});
    render();

    await vi.waitFor(() => expect(publicRecordingReads()).toBe(1));
    await settle(400);

    await act(async () => {
      buttonNamed("trashRoute.restore")?.click();
    });

    expect(mocks.restoreRecording).toHaveBeenCalledWith({ id: SHARE_ID });
    expect(mocks.gateRefetch).toHaveBeenCalledTimes(1);
    expect(mocks.resetRestore).toHaveBeenCalledTimes(1);
  });

  it("tells a viewer who can't restore a trashed clip to ask the owner", async () => {
    signIn();
    mocks.gateStatus = { state: "trashed", role: "viewer" };
    mocks.loaderData = loaderData({});
    render();

    await vi.waitFor(() => expect(publicRecordingReads()).toBe(1));
    await settle(400);

    expect(pageState()).toMatchObject({
      heading: "sharePage.clipInTrash",
      accessState: "trashed",
    });
    expect(container.textContent).toContain("sharePage.clipInTrashAskOwner");
    expect(container.textContent).not.toContain("trashRoute.restore");
  });

  it("waits for the session before treating Not found as final", async () => {
    mocks.sessionStatus = "loading";
    mocks.loaderData = loaderData({ recording: trashedPublicClip });
    render();

    await vi.waitFor(() => expect(publicRecordingReads()).toBe(1));
    await settle(400);

    expect(pageState()).toMatchObject({
      heading: null,
      loadingPlaceholder: true,
    });
  });
});

describe("share page server data for a clip in Trash", () => {
  function recordingRow(overrides: Record<string, unknown> = {}) {
    return {
      id: SHARE_ID,
      title: "Quarterly roadmap",
      description: "Pricing changes for Q4",
      thumbnailUrl: "https://media.example.test/clip-1/thumb.jpg",
      animatedThumbnailUrl: null,
      updatedAt: "2026-10-24T12:00:00.000Z",
      sharePasswordVersion: null,
      visibility: "public",
      status: "ready",
      ownerEmail: "owner@example.test",
      organizationId: null,
      password: null,
      expiresAt: null,
      archivedAt: null,
      trashedAt: null,
      sourceAppName: null,
      videoUrl: "https://media.example.test/clip-1/video.mp4",
      ...overrides,
    };
  }

  async function loadShare(row?: Record<string, unknown>) {
    mocks.recordingRows = row ? [row] : [];
    const response = (await loader({
      params: { shareId: SHARE_ID },
      url: new URL(`https://clips.example.test/share/${SHARE_ID}`),
    } as unknown as Parameters<typeof loader>[0])) as unknown as {
      data: Record<string, unknown>;
      init: { status?: number; headers: Record<string, string> };
    };
    const pageData = response.data;
    const tags = meta({ loaderData: pageData } as unknown as Parameters<
      typeof meta
    >[0]);
    return { response, pageData, tags };
  }

  it.each(["public", "private"])(
    "serves a trashed %s clip the same page data and meta tags as a missing one",
    async (visibility) => {
      const missing = await loadShare();
      const trashed = await loadShare(
        recordingRow({ visibility, trashedAt: "2026-10-24T12:00:00.000Z" }),
      );

      expect(trashed).toEqual(missing);
      expect(trashed.response.init.headers).toEqual({
        [SSR_MAX_AGE_HEADER]: "60",
      });
    },
  );

  it("keeps the title and image of a public clip that is not in Trash", async () => {
    const { response, pageData, tags } = await loadShare(recordingRow());
    expect(response.init.headers).toEqual({ [SSR_MAX_AGE_HEADER]: "60" });

    expect(pageData).toMatchObject({
      recording: { title: "Quarterly roadmap" },
    });
    expect(tags).toContainEqual({
      property: "og:title",
      content: "Quarterly roadmap · Clips",
    });
    expect(tags).toContainEqual(
      expect.objectContaining({ property: "og:image" }),
    );
  });

  it("keeps the no-access page data for a private clip", async () => {
    const { response } = await loadShare(
      recordingRow({ visibility: "private" }),
    );

    expect(response).toMatchObject({
      data: { recording: null, accessDeniedStatus: 401 },
      init: { status: 401 },
    });
  });
});
