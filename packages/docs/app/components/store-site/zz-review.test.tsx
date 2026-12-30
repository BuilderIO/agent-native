import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { loadLocalizedReview } from "../../lib/localized-review.server";
import { reviewReport } from "../../lib/store-review.server";
import { reviewFor } from "./guides";
import { StoreReview } from "./store-review";

it("prints the GridCraft review", async () => {
  const report = reviewReport(reviewFor("gridcraft")!);
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <StoreReview {...report} />
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  );
  const speed = html.split('id="performance"')[1]!.split("</section>")[0]!;
  const text = speed
    .replace(/<\/(p|li|summary|div|h\d|dt|dd)>/g, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/(\n ?)+/g, "\n");
  const german = await loadLocalizedReview("de-de", "gridcraft");
  const de = german?.trials.map((t) => t.summary).join("\n--\n");
  throw new Error(`\n@@REVIEW@@\n${text}\n@@DE@@\n${de}\n@@END@@`);
});
