// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";

const consent = vi.hoisted(() => ({
  performance: false,
  targeting: false,
  grant: () => {},
  revoke: () => {},
}));
vi.mock("@agent-native/core/client/consent", () => ({
  consentDecision: (category: "performance" | "targeting") => consent[category],
  whenConsentAllows: (
    _: string,
    run: () => void,
    options: { revoke: () => void },
  ) => {
    consent.grant = run;
    consent.revoke = options.revoke;
  },
}));
vi.mock("@agent-native/core/client/analytics", () => ({
  getAnalyticsAnonymousId: () => "10000000-0000-4000-8000-000000000000",
  getAnalyticsSessionId: () => "20000000-0000-4000-8000-000000000000",
}));

afterEach(() => {
  consent.revoke();
  consent.performance = false;
  consent.targeting = false;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("sends a single consented view per public route and only bounded action and performance data", async () => {
  const request = vi.fn().mockResolvedValue({});
  vi.stubGlobal("fetch", request);
  vi.stubGlobal("__SITE_PUBLIC_PATHS__", [
    "/",
    "/apps/alternatives/photoshop/",
    "/apps/store/photocraft/",
    "/download/",
  ]);
  vi.spyOn(document, "referrer", "get").mockReturnValue(
    "https://gemini.google.com/app/private",
  );
  const listener = vi.spyOn(document, "addEventListener");
  const { trackSitePage, reportVitals } = await import("./site-analytics");
  history.replaceState(
    null,
    "",
    "/apps/alternatives/photoshop/?utm_campaign=private#private",
  );
  trackSitePage();
  expect(request).not.toHaveBeenCalled();
  consent.performance = true;
  consent.grant();
  trackSitePage();
  expect(request).toHaveBeenCalledTimes(1);
  const props = (i: number) =>
    JSON.parse(request.mock.calls[i]?.[1].body).properties;
  expect(props(0)).toMatchObject({
    page: "/apps/alternatives/photoshop/",
    channel: "Withheld",
  });
  const click = listener.mock.calls.find(
    ([name]) => name === "click",
  )?.[1] as EventListener;
  const link = document.createElement("a");
  link.href = "/download/#store=app/photocraft";
  function follow() {
    click({
      target: link,
      isTrusted: true,
      button: 0,
    } as unknown as MouseEvent);
  }
  follow();
  expect(props(1)).toMatchObject({
    action: "get_desktop",
    target_app: "photocraft",
  });
  consent.targeting = true;
  history.pushState(
    null,
    "",
    "/es-es/download?utm_campaign=private#store=app/photocraft",
  );
  trackSitePage();
  expect(props(2)).toMatchObject({
    locale: "es-ES",
    page: "/download/",
    channel: "AI referral",
    assistant: "Gemini",
    campaign: "Other campaign",
  });
  link.href =
    "https://github.com/BuilderIO/agent-native-desktop-releases/releases/download/v1/Agent-Native-arm64.dmg";
  follow();
  expect(props(3)).toMatchObject({
    action: "download",
    os: "macOS",
    target_app: "photocraft",
  });
  // A mod's Get dialog names its mod where the link only reaches the app.
  const dialog = document.createElement("div");
  dialog.dataset.storeMod = "photocraft-darkroom";
  dialog.append(link);
  link.href = "agentnative-app://store/app/photocraft";
  follow();
  expect(props(4)).toMatchObject({
    action: "open_in_app",
    target_app: "photocraft",
    target_mod: "photocraft-darkroom",
  });
  reportVitals({ route: "private", lcp_ms: 700 });
  expect(props(5)).toMatchObject({ page: "/download/", lcp_ms: 700 });
  history.pushState(null, "", "/apps/store/private/");
  trackSitePage();
  follow();
  history.pushState(null, "", "/");
  consent.performance = false;
  consent.revoke();
  trackSitePage();
  follow();
  reportVitals({ cls: 0 });
  expect(request).toHaveBeenCalledTimes(6);
  expect(JSON.stringify(request.mock.calls)).not.toContain("private");
  expect(request.mock.calls[0]?.[1]).toMatchObject({
    referrerPolicy: "no-referrer",
    credentials: "omit",
  });
});

it("marks a browser's visits internal from the opt-in link until it opts out", async () => {
  const request = vi.fn().mockResolvedValue({});
  vi.stubGlobal("fetch", request);
  vi.stubGlobal("__SITE_PUBLIC_PATHS__", ["/", "/apps/", "/download/"]);
  consent.performance = true;
  const { trackSitePage } = await import("./site-analytics");
  const visit = (url: string) => {
    history.pushState(null, "", url);
    trackSitePage();
    consent.grant();
    return JSON.parse(request.mock.lastCall?.[1].body).properties;
  };
  expect(visit("/")).toMatchObject({ page: "/", internal: false });
  expect(visit("/apps/?an_internal=1")).toMatchObject({
    page: "/apps/",
    internal: true,
  });
  expect(visit("/download/")).toMatchObject({
    page: "/download/",
    internal: true,
  });
  expect(visit("/?an_internal=yes")).toMatchObject({
    page: "/",
    internal: true,
  });
  expect(visit("/apps/?an_internal=0")).toMatchObject({
    page: "/apps/",
    internal: false,
  });
  expect(JSON.stringify(request.mock.calls)).not.toContain("an_internal");
});

it.each([
  ["chatgpt.com", "", "", "AI referral", "ChatGPT"],
  ["WWW.ChatGPT.com", "", "", "AI referral", "ChatGPT"],
  ["chatgpt.com", "&utm_medium=cpc", "", "Paid", undefined],
  ["chatgpt.com", "&gclid=click", "", "Paid", undefined],
  ["chatgpt.com", "&msclkid=click", "", "Paid", undefined],
  [
    "chatgpt.com",
    "&utm_medium=paid",
    "https://claude.ai/",
    "AI referral",
    "Claude",
  ],
  ["private-source", "", "", "Other campaign", undefined],
])(
  "attributes source %s%s with referrer %s",
  async (source, extra, referrer, channel, assistant) => {
    const request = vi.fn().mockResolvedValue({});
    vi.stubGlobal("fetch", request);
    vi.stubGlobal("__SITE_PUBLIC_PATHS__", ["/"]);
    vi.spyOn(document, "referrer", "get").mockReturnValue(referrer);
    history.replaceState(null, "", `/?utm_source=${source}${extra}`);
    consent.performance = true;
    consent.targeting = true;
    const { trackSitePage } = await import("./site-analytics");
    trackSitePage();
    consent.grant();
    const call = request.mock.calls.at(0);
    expect.assert(call, "Expected a pageview request");
    const body = call[1].body;
    const props = JSON.parse(body).properties;
    expect(props.channel).toBe(channel);
    expect(props.assistant).toBe(assistant);
    expect(body).not.toContain(source);
  },
);
