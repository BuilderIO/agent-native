import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import { localizedTaskLabels } from "../../lib/task-labels.server";
import { DOCS_LOCALES } from "../docs-locale";
import {
  abletonLivePerformance,
  abletonLiveTrial,
} from "./guides/ableton-live-performance";
import { LeadQuote, MoreQuotes } from "./store-app-review";
import { Development } from "./store-development-chart";
import { EditorPerformance } from "./store-editor-performance";

const NON_ENGLISH_LOCALES = DOCS_LOCALES.filter((l) => l !== "en-US");

const sampleQuotes = [
  {
    kind: "good" as const,
    text: "Fast workflow",
    source: "Reddit",
    url: "https://example.com/1",
  },
  {
    kind: "bad" as const,
    text: "Missing plugin",
    source: "Hacker News",
    url: "https://example.com/2",
  },
  {
    kind: "good" as const,
    text: "Clean MIDI editor",
    source: "Forum",
    url: "https://example.com/3",
  },
  {
    kind: "bad" as const,
    text: "Needs more presets",
    source: "Blog",
    url: "https://example.com/4",
  },
];

describe("Guide shared sections i18n", () => {
  it("localizes Development, EditorPerformance, TimingChart, and LeadQuote/MoreQuotes across all 10 non-English locales while preserving English", async () => {
    const enMessages = await loadDocsMessages("en-US");
    const enHtml = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/apps/alternatives/ableton-live/"]}>
        <AgentNativeI18nProvider
          catalog={docsI18nCatalog}
          initialLocale="en-US"
          initialMessages={enMessages}
        >
          <Development names={["Ableton Live", "openDAW", "Helio"]} />
          <EditorPerformance
            trial={abletonLiveTrial}
            extras={[]}
            slug="ableton-live"
            text={abletonLivePerformance}
            summary={abletonLivePerformance.summary}
          />
          <LeadQuote
            quotes={sampleQuotes}
            panel="quotes-panel"
            open={false}
            onToggle={() => {}}
          />
          <MoreQuotes quotes={sampleQuotes} panel="quotes-panel" open />
        </AgentNativeI18nProvider>
      </MemoryRouter>,
    );
    expect(enHtml).toContain("How we grade development");
    expect(enHtml).toContain("Shorter bars are faster");
    expect(enHtml).toContain("Median time · Shorter bars are faster");
    expect(enHtml).toContain("Speed by task");
    expect(enHtml).toContain("Show all timings");
    expect(enHtml).toContain("2 more user report highlights");
    expect(enHtml).toContain("What people like");
    expect(enHtml).toContain("What people dislike");

    for (const locale of NON_ENGLISH_LOCALES) {
      const messages = await loadDocsMessages(locale);
      const taskLabels = localizedTaskLabels(locale, [abletonLiveTrial]);
      const seg = `/${locale.toLowerCase()}`;
      const html = renderToStaticMarkup(
        <MemoryRouter
          initialEntries={[`${seg}/apps/alternatives/ableton-live/`]}
        >
          <AgentNativeI18nProvider
            catalog={docsI18nCatalog}
            initialLocale={locale}
            initialMessages={messages}
          >
            <Development names={["Ableton Live", "openDAW", "Helio"]} />
            <EditorPerformance
              trial={abletonLiveTrial}
              extras={[]}
              slug="ableton-live"
              text={abletonLivePerformance}
              summary={abletonLivePerformance.summary}
              taskLabels={taskLabels}
            />
            <LeadQuote
              quotes={sampleQuotes}
              panel="quotes-panel"
              open={false}
              onToggle={() => {}}
            />
            <MoreQuotes quotes={sampleQuotes} panel="quotes-panel" open />
          </AgentNativeI18nProvider>
        </MemoryRouter>,
      );

      expect(html, `${locale} leaked How we grade development`).not.toContain(
        "How we grade development",
      );
      expect(html, `${locale} leaked commercial product`).not.toContain(
        "Established commercial product, still updated regularly.",
      );
      expect(html, `${locale} leaked raw aria key`).not.toContain(
        "Changes aria",
      );
      expect(html, `${locale} leaked English release clause`).not.toContain(
        "a public release in each of the last",
      );
      expect(html, `${locale} leaked English chart aria`).not.toContain(
        "public code per month",
      );
      expect(html, `${locale} leaked Shorter bars are faster`).not.toContain(
        "Shorter bars are faster",
      );
      expect(html, `${locale} leaked Speed by task`).not.toContain(
        "Speed by task",
      );
      expect(html, `${locale} leaked Show all timings`).not.toContain(
        "Show all timings",
      );
      expect(html, `${locale} leaked English MIDI task label`).not.toContain(
        "Import a 24,000-note MIDI file into the piano roll",
      );
      expect(html, `${locale} leaked user report highlights`).not.toContain(
        "more user report highlight",
      );
      expect(html, `${locale} leaked What people like`).not.toContain(
        "What people like",
      );
      expect(html, `${locale} leaked What people dislike`).not.toContain(
        "What people dislike",
      );
    }
  });
});
