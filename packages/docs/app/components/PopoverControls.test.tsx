// @vitest-environment jsdom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../i18n";
import {
  BuildOnlinePopover,
  BuilderLaunchLink,
} from "./BuilderWaitlistPopover";
import { TemplateLandingActions } from "./template-landing/TemplateLandingActions";
import { templates } from "./TemplateCard";
import { Button } from "./website-redesign/ds/button";

const clips = templates.find((template) => template.slug === "clips");
if (!clips) throw new Error("Clips template is missing");

beforeEach(() => {
  // Attribution storage depends on the visitor's time zone, so pin it.
  const realOptions = new Intl.DateTimeFormat().resolvedOptions();
  vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
    ...realOptions,
    timeZone: "America/Los_Angeles",
  });
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function renderWithProviders(children: ReactNode) {
  return render(
    <MemoryRouter>
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale="en-US"
        initialPreference="en-US"
        persistPreference={false}
      >
        {children}
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  );
}

function expectAnimatedPopover(element: HTMLElement) {
  expect(element.className).toContain("data-[state=open]:animate-in");
  expect(element.className).toContain("data-[state=closed]:animate-out");
  expect(element.className).toContain("data-[side=bottom]:slide-in-from-top-2");
}

describe("docs popover controls", () => {
  it("opens Builder launch links in a new tab", () => {
    renderWithProviders(
      <>
        <BuilderLaunchLink />
        <BuilderLaunchLink trigger={<a href="/docs">Custom launch</a>} />
      </>,
    );

    for (const name of ["Launch Builder", "Custom launch"]) {
      const link = screen.getByRole("link", { name });
      const url = new URL(link.getAttribute("href") ?? "");
      expect(url.origin + url.pathname).toBe("https://builder.io/signup");
      expect(url.searchParams.get("initialPrompt")).toBe(
        "Create a new Agent-Native app.",
      );
      expect(url.searchParams.get("useFusion")).toBe("true");
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    }
  });

  it("launches online builds directly in Fusion without a waitlist", () => {
    renderWithProviders(
      <BuildOnlinePopover
        location="templates_index"
        trigger={
          <Button variant="white" icon={null} compact>
            Build online
          </Button>
        }
      />,
    );

    const link = screen.getByRole("link", { name: "Build online" });
    const url = new URL(link.getAttribute("href") ?? "");
    expect(url.origin + url.pathname).toBe("https://builder.io/signup");
    expect(url.searchParams.get("initialPrompt")).toBe(
      "Create a new Agent-Native app.",
    );
    expect(url.searchParams.get("useFusion")).toBe("true");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(screen.queryByText(/waitlist/i)).toBeNull();
  });

  it("keeps Customize It modes inside the shared animated popover", () => {
    renderWithProviders(<TemplateLandingActions template={clips} />);

    fireEvent.click(screen.getByRole("button", { name: "Customize It" }));

    const customizeOnline = screen.getByRole("button", {
      name: /^Online/,
    });
    const content = customizeOnline.closest("[role=dialog]");
    expect(content).not.toBeNull();
    expectAnimatedPopover(content as HTMLElement);
    expect(screen.queryByText("Join waitlist")).toBeNull();

    fireEvent.click(customizeOnline);
    expect(screen.getByText("Build in the browser")).toBeTruthy();
    const launch = screen.getByRole("link", { name: "Launch Builder" });
    const launchUrl = new URL(launch.getAttribute("href") ?? "");
    expect(launchUrl.searchParams.get("initialPrompt")).toBe(
      "Customize the Agent-Native Clips template for my workflow.",
    );
    expect(launchUrl.searchParams.get("useFusion")).toBe("true");
  });

  // oracle-change: the primary action downloads the desktop app instead of opening the hosted app.
  it("sends the primary action to the desktop download page", () => {
    renderWithProviders(<TemplateLandingActions template={clips} />);

    const link = screen.getByRole("link", {
      name: "Download the desktop app",
    });
    expect(link.getAttribute("href")).toBe("/download/");
    expect(link.getAttribute("target")).toBeNull();
  });
});
