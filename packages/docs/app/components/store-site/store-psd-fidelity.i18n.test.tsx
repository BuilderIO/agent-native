// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, assert, expect, it } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import { loadLocalizedReview } from "../../lib/localized-review.server";
import { loader } from "../../routes/apps.alternatives.$slug";
import type { DocsLocale } from "../docs-locale";
import { StoreAlternatives } from "./store-alternatives";
import { StoreReview } from "./store-review";

afterEach(cleanup);

const ENGLISH_LEAKS = [
  "PSD compatibility",
  "How closely did PhotoCraft match Photoshop?",
  "What we checked",
  "How the two Mac apps compare",
  "Pixel comparison code",
  "How we checked these files",
  "PhotoCraft · Area outside tolerance",
  "Size differs",
  "Download the Hubble project",
];

it.each<DocsLocale>(["ja-JP", "de-DE", "hi-IN", "ar-SA", "zh-CN"])(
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

    const section = container.querySelector("#file-compatibility");
    assert(section, `#file-compatibility missing in ${locale}`);
    expect(section.querySelectorAll("details tbody tr")).toHaveLength(26);
    expect(section.querySelector("#psd-benchmark")).not.toBeNull();
    expect(
      section.querySelector('img[src*="m17-embedded.webp"]'),
    ).not.toBeNull();

    const text = section.textContent;
    for (const leak of ENGLISH_LEAKS) {
      expect(text).not.toContain(leak);
    }

    // Main grade table rows link directly to #file-compatibility when filesLive.
    for (const rowId of [
      "score-photocraft",
      "score-compositor",
      "score-gimp",
    ]) {
      const row = container.querySelector(`#${rowId}`);
      assert(row, `#${rowId} missing in ${locale}`);
      expect(
        row.querySelector('td a[href="#file-compatibility"]'),
      ).not.toBeNull();
    }

    // Linked grade previews localize .sr-only compatibility samples (no English leak).
    for (const optionId of [
      "option-photocraft",
      "option-compositor",
      "option-gimp",
    ]) {
      const option = container.querySelector(`#${optionId}`);
      assert(option, `#${optionId} missing in ${locale}`);
      const compatLink = option.querySelector('a[href="#file-compatibility"]');
      assert(
        compatLink,
        `#${optionId} compatibility link missing in ${locale}`,
      );
      const srText = Array.from(compatLink.querySelectorAll(".sr-only"))
        .map((el) => el.textContent)
        .join(" ");
      expect(srText.trim().length).toBeGreaterThan(0);
      expect(srText).not.toContain("16 of 19 files");
      expect(srText).not.toContain("10 of 19 files");
      expect(srText).not.toContain("6 of 12 different files, opening only");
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
  expect(section.textContent).toContain(
    "How closely did PhotoCraft match Photoshop?",
  );
});

it.each<DocsLocale>(["ja-JP", "de-DE"])(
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
    const text = section.textContent;
    for (const leak of ENGLISH_LEAKS) {
      expect(text).not.toContain(leak);
    }
  },
);
