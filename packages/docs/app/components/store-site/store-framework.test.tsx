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

it("sends colored code, every result and the main links in the server page", () => {
  const html = renderToStaticMarkup(page);
  const hrefs = [...html.matchAll(/<a[^>]*href="([^"]*)"/g)].map(
    ([, href = ""]) => href.replace(/\/$/, ""),
  );
  expect(hrefs).toEqual(
    expect.arrayContaining([
      "/apps",
      "/apps/mods",
      "/docs/getting-started",
      "/docs/deploy-an-app",
      "/docs/actions-package-next",
      "https://nextjs.org/docs",
      "https://docs.astro.build",
    ]),
  );
  expect(html).toContain("--shiki-dark");
  for (const text of ["useActionMutation", "curl", "callAgent", "pnpm"])
    expect(html).toContain(text);
});

it("shows what happens in the surface you pick", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  Element.prototype.scrollIntoView = vi.fn();
  render(page);
  const shown = () =>
    [
      ...document.querySelectorAll("#framework-surface > div:not([hidden])"),
    ].map((node) => node.querySelector("h2")?.textContent);
  expect(shown()).toEqual(["The agent in your app runs it"]);
  fireEvent.click(screen.getByRole("button", { name: "CLI" }));
  expect(shown()).toEqual(["Run it from your terminal"]);
  expect(
    screen.getByRole("button", { name: "CLI" }).getAttribute("aria-pressed"),
  ).toBe("true");
});

it("marks Clips and Design as live, and Mail and Calendar as early builds", () => {
  render(page);
  const status = (id: string) =>
    document.querySelector(`a[href*="/apps/store/${id}"]`)?.textContent;
  for (const id of ["clips", "design"]) expect(status(id)).toMatch(/Live/);
  for (const id of ["mail", "calendar"])
    expect(status(id)).toMatch(/Early build/);
});

it("copies the create command and the agent prompt, at the top and the end", async () => {
  vi.mocked(copyText).mockResolvedValue(true);
  render(page);
  const commands = screen.getAllByRole("button", {
    name: "Copy install command",
  });
  expect(commands).toHaveLength(2);
  for (const button of commands) fireEvent.click(button);
  fireEvent.click(screen.getByRole("button", { name: /Copy the prompt/ }));
  fireEvent.click(screen.getByRole("button", { name: "Copy prompt" }));
  expect(await screen.findAllByText("Copied")).toHaveLength(4);
  const command = "npx @agent-native/core@latest create my-app";
  const prompt = expect.stringContaining(
    "https://www.agent-native.com/docs/create-with-an-agent/",
  );
  expect(vi.mocked(copyText).mock.calls.map(([text]) => text)).toEqual([
    command,
    command,
    prompt,
    prompt,
  ]);
});
