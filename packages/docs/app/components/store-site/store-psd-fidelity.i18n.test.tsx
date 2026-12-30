// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, assert, expect, it } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import { loadLocalizedReview } from "../../lib/localized-review.server";
import { loader } from "../../routes/apps.alternatives.$slug";
import { DOCS_LOCALES, type DocsLocale } from "../docs-locale";
import { StoreAlternatives } from "./store-alternatives";
import { StoreReview } from "./store-review";

afterEach(cleanup);

const ENGLISH_LEAKS = [
  "PSD compatibility",
  "Very large PSDs may not open",
  "Check textures, shadows",
  "Color differences across 22 PSDs",
  "What we checked",
  "How the two Mac apps compare",
  "Pixel comparison code",
  "How we checked these files",
  "PhotoCraft · Area outside tolerance",
  "Size differs",
  "Download the Hubble project",
];

it.each(DOCS_LOCALES.filter((locale) => locale !== "en-US"))(
  "renders localized Photoshop PsdFidelity with live grade and FAQ #file-compatibility links in %s",
  async (locale) => {
    const seg = locale.toLowerCase();
    const path = `/${seg}/apps/alternatives/photoshop/`;
    const [messages, page] = await Promise.all([
      loadDocsMessages(locale),
      loader({
        params: { slug: "photoshop", locale: seg },
        request: new Request("https://www.agent-native.com" + path),
      }),
    ]);
    assert("title" in page);
    const { container } = render(
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale={locale}
        initialMessages={messages}
      >
        <MemoryRouter initialEntries={[path]}>
          <StoreAlternatives page={page} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );

    const reviewActions = container.querySelectorAll(
      `#option-photocraft a[href="/${seg}/apps/reviews/photocraft/"]`,
    );
    expect([...reviewActions].some((link) => link.querySelector("svg"))).toBe(
      true,
    );

    // Compositor's speed note comes from the larger-file test, not the first trial.
    expect(
      container.querySelector('#score-compositor a[href="#performance"]')
        ?.textContent,
    ).toContain("85.5");
    const section = container.querySelector("#file-compatibility");
    assert(section, `#file-compatibility missing in ${locale}`);
    expect(section.querySelectorAll("details tbody tr")).toHaveLength(26);
    expect(section.querySelector("#psd-benchmark")).not.toBeNull();
    expect(
      section.querySelector('img[src*="m17-embedded.webp"]'),
    ).not.toBeNull();

    expect(
      section.querySelector("#psd-benchmark figcaption")?.textContent,
    ).toContain("22");
    expect(section.querySelector("details")?.hasAttribute("open")).toBe(false);
    const text = section.textContent;
    for (const leak of ENGLISH_LEAKS) {
      expect(text).not.toContain(leak);
    }

    // Each preview must announce the same localized file result as its table row.
    for (const app of ["photocraft", "compositor", "gimp"]) {
      const rowSample = container
        .querySelector(
          `#score-${app} td a[href="#file-compatibility"] .sr-only`,
        )
        ?.textContent.trim();
      const previewSamples = Array.from(
        container.querySelectorAll(
          `#option-${app} a[href="#file-compatibility"] .sr-only`,
        ),
        (el) => el.textContent.trim(),
      );
      assert(rowSample, `Missing ${app} file result in ${locale}`);
      expect(previewSamples).toContain(rowSample);
      expect(rowSample).not.toMatch(/of (19 files|12 different files)/);
    }

    // Both grade table / preview and FAQ link to #file-compatibility.
    const fileLinks = container.querySelectorAll(
      'a[href="#file-compatibility"]',
    );
    expect(fileLinks.length).toBeGreaterThanOrEqual(8);
    const faqSection = container.querySelector("#questions");
    assert(faqSection, `#questions missing in ${locale}`);
    expect(
      faqSection.querySelector('a[href="#file-compatibility"]'),
    ).not.toBeNull();

    // #recommendation and #references restored and localized.
    const rec = container.querySelector("#recommendation");
    assert(rec, `#recommendation missing in ${locale}`);
    expect(rec.textContent).not.toContain("Should you switch?");
    expect(rec.textContent).not.toContain("Choose PhotoCraft for familiar");

    const refs = container.querySelector("#references");
    assert(refs, `#references missing in ${locale}`);
    expect(refs.textContent).not.toContain("Further reading");
    expect(refs.textContent).not.toContain("View sources");
    expect(refs.textContent).not.toContain("A business card mockup");
    expect(refs.querySelectorAll("#guide-references li")).toHaveLength(6);
  },
);

it("preserves English PsdFidelity rendering on en-US Photoshop", async () => {
  const path = "/apps/alternatives/photoshop/";
  const [messages, page] = await Promise.all([
    loadDocsMessages("en-US"),
    loader({
      params: { slug: "photoshop" },
      request: new Request("https://www.agent-native.com" + path),
    }),
  ]);
  assert("title" in page);
  const { container } = render(
    <AgentNativeI18nProvider
      catalog={docsI18nCatalog}
      initialLocale="en-US"
      initialMessages={messages}
    >
      <MemoryRouter initialEntries={[path]}>
        <StoreAlternatives page={page} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  const section = container.querySelector("#file-compatibility");
  assert(section);
  expect(section.textContent).toContain("PSD compatibility");
  // oracle-change: Only 22 of the 26 files support a direct color comparison.
  expect(section.querySelector("#psd-benchmark figcaption")?.textContent).toBe(
    "Color differences across 22 PSDs",
  );
  const samples = section.querySelector("details tbody")?.closest("details");
  assert(samples);
  expect(samples.open).toBe(false);
  expect(samples.textContent).toContain("Three 32-bit files");
  expect(samples.textContent).toContain("one artboard");
});

it.each<DocsLocale>(DOCS_LOCALES.filter((locale) => locale !== "en-US"))(
  "renders localized solo PsdFidelity on PhotoCraft review in %s",
  async (locale) => {
    const seg = locale.toLowerCase();
    const [messages, report] = await Promise.all([
      loadDocsMessages(locale),
      loadLocalizedReview(seg, "photocraft"),
    ]);
    assert(report?.grid);
    const { questions, ...props } = report;
    const { container } = render(
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale={locale}
        initialMessages={messages}
      >
        <MemoryRouter initialEntries={[`/${seg}/apps/reviews/photocraft/`]}>
          <StoreReview
            {...props}
            grid={report.grid}
            {...(questions && { questions })}
          />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    const section = container.querySelector("#file-compatibility");
    assert(section);
    expect(section.querySelectorAll("details tbody tr")).toHaveLength(26);
    expect(
      section.querySelector("#psd-benchmark figcaption")?.textContent,
    ).toContain("22");
    expect(section.querySelector("details")?.hasAttribute("open")).toBe(false);
    const text = section.textContent;
    for (const leak of ENGLISH_LEAKS) {
      expect(text).not.toContain(leak);
    }
  },
);
