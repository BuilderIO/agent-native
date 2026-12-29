// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import { DOCS_LOCALES } from "../docs-locale";
import { ImageRow } from "./store-image-row";
import { InterfaceGallery } from "./store-interface-gallery";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

const image = (label: string) => ({
  label,
  src: `/store-preview/guides/${label}.webp`,
  alt: label,
});

it("stacks the pictures beside a workflow on phones and pairs them from there up", () => {
  // Only a finished build has the smaller copies a browser picks from.
  vi.stubEnv("PROD", true);
  const view = render(<ImageRow beside images={[image("a"), image("b")]} />);
  const picture = view.getByAltText("a");
  const row = picture.closest("figure")?.parentElement;
  expect(row?.classList.contains("sm:grid-cols-2")).toBe(true);
  expect(row?.classList.contains("grid-cols-2")).toBe(false);
  // A stacked picture is as wide as the page, so phones load it at that size.
  expect(picture.getAttribute("sizes")).toBe(
    "(min-width: 1280px) 400px, (min-width: 640px) 46vw, 92vw",
  );
});

it.each(DOCS_LOCALES)(
  "keeps product and mod names in %s image labels",
  async (locale) => {
    const messages = await loadDocsMessages(locale);
    const label = "Agent-Native Calendar with the Conflict Preview mod";
    const view = render(
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale={locale}
        initialMessages={messages}
      >
        <ImageRow images={[{ ...image("week"), label }]} />
      </AgentNativeI18nProvider>,
    );
    const text = view.container.textContent;
    expect(text).toContain("Agent-Native Calendar");
    expect(text).toContain("Conflict Preview");
    expect(text.includes(label)).toBe(locale === "en-US");
  },
);

it("opens pictures in place and keeps the caption and credit with the selected image", async () => {
  const messages = await loadDocsMessages("en-US");
  const view = render(
    <AgentNativeI18nProvider
      catalog={docsI18nCatalog}
      initialLocale="en-US"
      initialMessages={messages}
    >
      <InterfaceGallery
        slides={[
          image("a"),
          {
            ...image("b"),
            src: "/store-preview/guides/conductor/t3-phone.webp",
            caption: "Approve a command",
          },
        ]}
      />
    </AgentNativeI18nProvider>,
  );
  fireEvent.click(view.getByAltText("a"));
  const dialog = screen.getByRole("dialog");
  fireEvent.keyDown(dialog, { key: "ArrowRight" });
  expect(dialog.querySelector("img")?.alt).toBe("b");
  expect(dialog.textContent).toContain("Approve a command");
  expect(dialog.textContent).toContain("T3 Tools");
  fireEvent.keyDown(dialog, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("places the maker credit below each T3 screenshot", async () => {
  const messages = await loadDocsMessages("en-US");
  const view = render(
    <AgentNativeI18nProvider
      catalog={docsI18nCatalog}
      initialLocale="en-US"
      initialMessages={messages}
    >
      <ImageRow
        images={["conductor/t3-phone", "t3-review/t3-commit"].map(image)}
      />
    </AgentNativeI18nProvider>,
  );
  const figures = view.getAllByRole("figure");
  expect(figures).toHaveLength(2);
  for (const figure of figures) {
    expect(figure.querySelector("a + figcaption a")?.textContent).toBe(
      "T3 Tools",
    );
  }
});
