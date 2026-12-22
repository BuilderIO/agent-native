// @vitest-environment jsdom
// oracle-change(packages/docs/app/components/website-redesign/hero-background.test.tsx): the animated background was removed with the old Framework page
// oracle-change(packages/docs/app/components/website-redesign/start-ctas.test.tsx): the old page's buttons were removed; the new page's links are covered here
// oracle-change(packages/docs/app/components/website-redesign/template-showcase.test.tsx): the unused template carousel was removed with the old Framework page

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { copyText } from "../website-redesign/ds/clipboard";
import { FrameworkPage } from "./store-framework";

vi.mock("../website-redesign/ds/clipboard", () => ({ copyText: vi.fn() }));

afterEach(cleanup);

const page = (
  <MemoryRouter>
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <FrameworkPage />
    </AgentNativeI18nProvider>
  </MemoryRouter>
);

it("sends the server page with ways to Apps, Mods and the start section", () => {
  const html = renderToStaticMarkup(page);
  const hrefs = [...html.matchAll(/<a[^>]*href="([^"]*)"/g)].map(
    ([, href = ""]) => href.replace(/\/$/, ""),
  );
  expect(hrefs).toEqual(
    expect.arrayContaining([
      "/apps",
      "/apps/mods",
      "#start",
      "/docs/getting-started",
      "/docs/deploy-an-app",
    ]),
  );
  expect(html).toContain('id="start"');
});

it("marks Clips and Design as live, and Mail and Calendar as early builds", () => {
  render(page);
  const status = (id: string) =>
    document.querySelector(`a[href*="/apps/store/${id}"]`)?.textContent;
  for (const id of ["clips", "design"]) expect(status(id)).toMatch(/Live/);
  for (const id of ["mail", "calendar"])
    expect(status(id)).toMatch(/Early build/);
});

it("copies the agent prompt and the create command", async () => {
  vi.mocked(copyText).mockResolvedValue(true);
  render(page);
  fireEvent.click(screen.getByRole("button", { name: "Copy prompt" }));
  fireEvent.click(screen.getByRole("button", { name: "Copy install command" }));
  expect(await screen.findAllByText("Copied")).toHaveLength(2);
  expect(vi.mocked(copyText).mock.calls.map(([text]) => text)).toEqual([
    expect.stringContaining(
      "https://www.agent-native.com/docs/create-with-an-agent/",
    ),
    "npx @agent-native/core@latest create my-app",
  ]);
});
