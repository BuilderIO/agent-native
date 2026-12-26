import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { wordPerformance, wordTrial } from "./guides/word-performance";
import { EditorPerformance } from "./store-editor-performance";

it("shows the size of each Word test and the note without opening the timings", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <EditorPerformance
          trial={wordTrial}
          extras={[]}
          slug="word"
          text={wordPerformance}
          summary={wordPerformance.summary}
        />
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  );
  const [chart = ""] = html.split("Show all timings");
  for (const size of [
    "836,000 words · 49 images",
    "1.7 million words",
    "418,000 words · 25 images",
  ])
    expect(chart).toContain(size);
  const [, below = ""] = html.split("</details>");
  expect(below).toContain(wordPerformance.note);
});
