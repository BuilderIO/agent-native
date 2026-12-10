// @vitest-environment jsdom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";

import { docsI18nCatalog } from "../i18n";
import type { LaunchAppSlug } from "./apps-domain-cutover";
import { TEMPLATE_SCREENSHOTS } from "./template-screenshots";
import { templates, TemplateCard } from "./TemplateCard";

afterEach(() => {
  cleanup();
});

function renderCard(slug: string) {
  const template = templates.find((entry) => entry.slug === slug);
  if (!template) {
    throw new Error(`No template fixture for slug "${slug}"`);
  }

  return renderTemplateCard(<TemplateCard template={template} />);
}

function renderTemplateCard(card: React.ReactNode) {
  return render(
    <MemoryRouter>
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale="en-US"
        initialPreference="en-US"
        persistPreference={false}
      >
        {card}
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  );
}

describe("TemplateCard screenshots", () => {
  it("uses both catalog screenshot variants as the card images", () => {
    const template = templates.find((entry) => entry.slug === "clips");
    const { container } = renderCard("clips");
    const images = Array.from(container.querySelectorAll("img"));

    expect(images).toHaveLength(2);
    expect(images[0]?.getAttribute("src")).toBe(template!.screenshot.dark);
    expect(images[1]?.getAttribute("src")).toBe(template!.screenshot.light);
    expect(images[1]?.getAttribute("alt")).toBe("");
  });

  it("has dark and light screenshots for every app in the catalog", () => {
    for (const template of templates) {
      expect(template.screenshot.dark).toMatch(/^\/app-hero-screenshots\//);
      expect(template.screenshot.light).toMatch(/^\/app-hero-screenshots\//);
      expect(TEMPLATE_SCREENSHOTS[template.slug]).toEqual(template.screenshot);
    }
  });
});

describe("TemplateCard copy", () => {
  it("renders only the description, matching the homepage carousel card", () => {
    const { container } = renderCard("clips");

    const clipsCopy = docsI18nCatalog.messages.templateLanding.clips;

    const paragraphs = Array.from(container.querySelectorAll("article p"));
    expect(paragraphs).toHaveLength(1);
    expect(paragraphs[0]?.textContent).toContain(clipsCopy.s008);
    expect(container.textContent).not.toContain(clipsCopy.s007Secondary);
  });
});

describe("TemplateCard cutover", () => {
  // oracle-change: Launch cards open on the hosted app or its workspace route.
  it.each([
    ["mail", "https://apps.agent-native.com/mail-2", "Mail"],
    ["calendar", "https://apps.agent-native.com/calendar-2", "Calendar"],
    ["content", "https://apps.agent-native.com/content-2", "Docs"],
    ["team-chat", "https://apps.agent-native.com/chat", "Team Chat"],
    ["design", "https://design.agent-native.com", "Design"],
    ["clips", "https://clips.agent-native.com", "Clips"],
  ] as const)(
    "uses the launch destination and screenshots for %s",
    (slug: LaunchAppSlug, href, name) => {
      const { container, getByRole } = renderTemplateCard(
        <TemplateCard launchApp={slug} />,
      );
      expect(getByRole("link").getAttribute("href")).toBe(href);
      expect(getByRole("heading").firstChild?.textContent).toBe(name);
      expect(
        Array.from(container.querySelectorAll("img"), (image) =>
          image.getAttribute("src"),
        ),
      ).toEqual([
        `/app-launch-screenshots/${slug}-dark.webp`,
        `/app-launch-screenshots/${slug}-light.webp`,
      ]);
    },
  );
});
