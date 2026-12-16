import type { EntryContext, RouterContextProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import handleDocumentRequest from "./entry.server";

vi.mock("react-router", () => ({
  ServerRouter: () => (
    <html>
      <head />
      <body>Content</body>
    </html>
  ),
}));

afterEach(() => vi.unstubAllEnvs());

async function render(path: string) {
  const response = await handleDocumentRequest(
    new Request(`https://content.test${path}`),
    200,
    new Headers(),
    { isSpaMode: false } as EntryContext,
    {} as RouterContextProvider,
  );
  expect(response.status).toBe(200);
  return response.text();
}

it("omits tracking scripts only from the chat preview", async () => {
  vi.stubEnv("GTM_CONTAINER_ID", "GTM-TEST");
  vi.stubEnv("GA_MEASUREMENT_ID", "G-TEST");
  vi.stubEnv("AGENT_NATIVE_ANALYTICS_PUBLIC_KEY", "anpk_test");
  for (const path of ["/view/page", "/view/page/?embedded=1"]) {
    const html = await render(path);
    expect(html).toContain("data-agent-native-chunk-recovery-bootstrap");
    expect(html).not.toContain("googletagmanager.com");
    expect(html).not.toContain("data-agent-native-analytics-config");
  }
  for (const path of ["/page/doc-1", "/settings/view/table"]) {
    const html = await render(path);
    expect(html).toContain("googletagmanager.com/gtm.js");
    expect(html).toContain("data-agent-native-analytics-config");
  }
});
