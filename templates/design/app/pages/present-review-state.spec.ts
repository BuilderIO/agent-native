import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  designQuery: vi.fn(),
  sourceQuery: vi.fn(),
  reviewEmbedSearch: "",
  reviewQuery: vi.fn(),
}));

vi.mock("@agent-native/core/client/hooks", () => ({
  useActionQuery: (...args: unknown[]) => mocks.designQuery(...args),
  useSession: () => ({ session: null }),
}));

vi.mock("@agent-native/core/client/host", () => ({
  injectSessionReplayIframeBootstrap: (html: string) => html,
  SESSION_REPLAY_IFRAME_ATTRIBUTE: "data-session-replay",
}));

vi.mock("@agent-native/core/client/i18n", () => ({
  useT: () => (key: string) => key,
}));

vi.mock("@agent-native/core/client/review", () => ({
  buildReviewThreads: () => [],
  ReviewStatusBadge: () => null,
  useReviewComments: (...args: unknown[]) => mocks.reviewQuery(...args),
}));

vi.mock("@agent-native/core/client/ui", () => ({
  buildSignInReturnHref: () => "/sign-in",
}));

vi.mock("@agent-native/core/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/shared")>()),
  normalizeDocumentTitle: (title: string) => title,
}));

vi.mock("@shared/review-summary", () => ({
  readDesignReviewSummary: () => null,
}));

vi.mock("@agent-native/toolkit/ui/base-ui/drawer", () => {
  const passthrough = ({ children }: { children?: ReactNode }) =>
    children ?? null;
  return {
    Drawer: passthrough,
    DrawerDescription: passthrough,
    DrawerHeader: passthrough,
    DrawerPopup: passthrough,
    DrawerTitle: passthrough,
  };
});

vi.mock("react-router", () => ({
  Link: () => null,
  useLocation: () => ({ hash: "" }),
  useNavigate: () => vi.fn(),
  useParams: () => ({ id: "design-1" }),
  useSearchParams: () => [new URLSearchParams(mocks.reviewEmbedSearch)],
}));

vi.mock("@/components/design/design-canvas/hit-test", () => ({
  appendHitTestResponder: (html: string) => html,
}));

vi.mock("@/components/design/review-link", () => ({
  reviewThreadIdFromHash: () => null,
}));

vi.mock("@/components/design/ReviewCommentsPanel", () => ({
  ReviewCommentsPanel: () => "review-comments-panel",
}));

vi.mock("@/components/QueryErrorState", () => ({
  QueryErrorState: () => "screen-read-error",
}));

vi.mock("@/components/ui/button", () => ({
  Button: ({ children }: { children?: ReactNode }) => children ?? null,
}));

vi.mock("@/components/ui/sheet", () => {
  const passthrough = ({ children }: { children?: ReactNode }) =>
    children ?? null;
  return {
    Sheet: passthrough,
    SheetContent: passthrough,
    SheetDescription: passthrough,
    SheetHeader: passthrough,
    SheetTitle: passthrough,
  };
});

vi.mock("@agent-native/toolkit/ui/base-ui/skeleton", () => ({
  Skeleton: () => "screen-read-skeleton",
}));

vi.mock("@/components/visual-editor/ReviewCanvasPins", () => ({
  ReviewCanvasPins: () => "review-canvas-pins",
}));

vi.mock("../components/design/design-canvas/local-runtime", () => ({
  withLocalRuntimes: (html: string) => html,
  withNativeShaderRuntime: (html: string) => html,
}));

import { prettyScreenName } from "@/lib/screen-names";

import Present from "./Present";
import {
  PRESENT_FORWARDED_KEY_MESSAGE,
  readPresentForwardedKey,
  resolvePresentEscapeAction,
  resolvePresentLinkTarget,
  shouldBlockPresentPageNavigation,
} from "./present-review-state";

const fileMetadata = [
  { id: "screen-1", filename: "index.html", fileType: "html" },
  { id: "screen-2", filename: "pricing.html", fileType: "html" },
  { id: "board", filename: "__board__.html", fileType: "html" },
];
const firstScreen = {
  ...fileMetadata[0],
  content: "<main>Preview</main>",
};
const fullFiles = [
  firstScreen,
  { ...fileMetadata[1], content: "<main>Pricing</main>" },
  { ...fileMetadata[2], content: "<body></body>" },
];
const readyQuery = {
  isLoading: false,
  isPending: false,
  isError: false,
  isFetching: false,
  refetch: () => {},
};

beforeEach(() => {
  mocks.sourceQuery.mockReset().mockReturnValue({
    ...readyQuery,
    data: { files: [firstScreen] },
  });
  mocks.designQuery.mockReset().mockImplementation((_, params) => ({
    ...(params?.fileId
      ? mocks.sourceQuery()
      : {
          ...readyQuery,
          data: {
            id: "design-1",
            title: "Example",
            files:
              params?.includeFileContent === false ? fileMetadata : fullFiles,
          },
        }),
  }));
});

describe("present review keyboard state", () => {
  it("closes the comments sheet before leaving presentation mode", () => {
    expect(
      resolvePresentEscapeAction({ commentsOpen: true, commentMode: false }),
    ).toBe("close-comments");
  });

  it("defers Escape to the staged pin composer while comment mode is active", () => {
    expect(
      resolvePresentEscapeAction({ commentsOpen: false, commentMode: true }),
    ).toBe("defer-to-comment-mode");
  });

  it("leaves presentation mode only when no review UI is active", () => {
    expect(
      resolvePresentEscapeAction({ commentsOpen: false, commentMode: false }),
    ).toBe("exit-presentation");
  });

  it("keeps Escape inside the review embed when no review UI is active", () => {
    expect(
      resolvePresentEscapeAction(
        { commentsOpen: false, commentMode: false },
        true,
      ),
    ).toBe("stay-in-review-embed");
  });

  it("blocks slide navigation while either review surface is active", () => {
    expect(
      shouldBlockPresentPageNavigation({
        commentsOpen: true,
        commentMode: false,
      }),
    ).toBe(true);
    expect(
      shouldBlockPresentPageNavigation({
        commentsOpen: false,
        commentMode: true,
      }),
    ).toBe(true);
    expect(
      shouldBlockPresentPageNavigation({
        commentsOpen: false,
        commentMode: false,
      }),
    ).toBe(false);
  });
});

describe("links between screens in presentation mode", () => {
  const screens = ["index.html", "pricing.html"];
  const link = (screen: string) => ({ type: "prototype-navigate", screen });

  it("targets the screen a link names, with or without its extension", () => {
    expect(resolvePresentLinkTarget(screens, link("pricing.html"))).toBe(1);
    expect(resolvePresentLinkTarget(screens, link("./Pricing"))).toBe(1);
  });

  it("stays put for a path no screen has and for other messages", () => {
    expect(resolvePresentLinkTarget(screens, link("missing.html"))).toBeNull();
    expect(resolvePresentLinkTarget(screens, link(""))).toBeNull();
    expect(
      resolvePresentLinkTarget(screens, { screen: "pricing.html" }),
    ).toBeNull();
  });
});

describe("Present review embed mode", () => {
  beforeEach(() => {
    mocks.reviewEmbedSearch = "";
    mocks.reviewQuery.mockReset().mockReturnValue({ data: { comments: [] } });
  });

  it("disables review fetches and omits review controls in embed mode", () => {
    mocks.reviewEmbedSearch = "reviewEmbed=1";

    const markup = renderToStaticMarkup(createElement(Present));

    expect(mocks.reviewQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: "design",
        resourceId: "design-1",
      }),
      { enabled: false },
    );
    expect(markup).toContain("data-design-preview-iframe");
    expect(markup).not.toContain("review.presentComments");
    expect(markup).not.toContain("pages.presentExitHint");
    expect(markup).not.toContain("review-comments-panel");
    expect(markup).not.toContain("review-canvas-pins");
  });

  it("keeps the review query and controls on the normal presentation route", () => {
    const markup = renderToStaticMarkup(createElement(Present));

    expect(mocks.reviewQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: "design",
        resourceId: "design-1",
      }),
      { enabled: true },
    );
    expect(markup).toContain("review.presentComments");
    expect(markup).toContain("review-comments-panel");
    expect(markup).toContain("review-canvas-pins");
  });
});

describe("Present pages", () => {
  beforeEach(() => {
    mocks.reviewEmbedSearch = "";
    mocks.reviewQuery.mockReset().mockReturnValue({ data: { comments: [] } });
  });

  it("pages through screens only, never the board file", () => {
    const markup = renderToStaticMarkup(createElement(Present));
    const pageButtons = markup.match(/<button[^>]*aria-label="[^"]*"/g) ?? [];

    expect(pageButtons).toHaveLength(2);
    expect(markup).toContain(
      `aria-label="${prettyScreenName("pricing.html")}"`,
    );
    expect(markup).not.toContain("__board__");
  });

  it("reads the page index and only the displayed screen's HTML", () => {
    const markup = renderToStaticMarkup(createElement(Present));

    expect(
      mocks.designQuery.mock.calls.map(([name, params]) => [name, params]),
    ).toEqual([
      [
        "get-design",
        { id: "design-1", includeFileContent: false, includeDesignData: false },
      ],
      [
        "get-design",
        { id: "design-1", fileId: "screen-1", includeDesignData: false },
      ],
    ]);
    expect(markup).toContain("&lt;main&gt;Preview&lt;/main&gt;");
  });

  it("keeps page navigation available while the displayed screen loads", () => {
    mocks.sourceQuery.mockReturnValueOnce({ ...readyQuery, isPending: true });

    const markup = renderToStaticMarkup(createElement(Present));

    expect(markup).toContain("screen-read-skeleton");
    expect(markup).not.toContain("data-design-preview-iframe");
    expect(markup).toContain(
      `aria-label="${prettyScreenName("pricing.html")}"`,
    );
  });

  it("shows a retry state when the requested source is missing", () => {
    mocks.sourceQuery.mockReturnValueOnce({
      ...readyQuery,
      data: { files: [] },
    });

    const markup = renderToStaticMarkup(createElement(Present));

    expect(markup).toContain("screen-read-error");
    expect(markup).not.toContain("data-design-preview-iframe");
  });

  it("forwards navigation keys out of the sandboxed prototype frame", () => {
    const markup = renderToStaticMarkup(createElement(Present));

    expect(markup).toContain("data-agent-native-present-keys");
    expect(
      readPresentForwardedKey({
        type: PRESENT_FORWARDED_KEY_MESSAGE,
        key: "ArrowRight",
      }),
    ).toBe("ArrowRight");
    expect(
      readPresentForwardedKey({
        type: PRESENT_FORWARDED_KEY_MESSAGE,
        key: "ArrowDown",
      }),
    ).toBeNull();
    expect(
      readPresentForwardedKey({ type: "other", key: "Escape" }),
    ).toBeNull();
  });
});
