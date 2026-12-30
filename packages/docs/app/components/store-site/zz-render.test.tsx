// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { storeFieldwork } from "../../lib/store-fieldwork.server";
import { reviewReport } from "../../lib/store-review.server";
import { originalGuide, reviewFor } from "./guides";
import { EditorPerformance } from "./store-editor-performance";

it("prints what readers get", () => {
  const data = storeFieldwork("en-US", "excel");
  const trial = data?.trial;
  const text = originalGuide("excel")?.performance;
  const out: string[] = [];
  for (const id of ["gridcraft", "univer"]) {
    const report = reviewReport(reviewFor(id)!);
    out.push(
      `REVIEW ${id}: ${report.trials.map((t) => `${t.scope ?? t.metric} [${t.runs.map((r) => r.app).join("+")}]`).join(" || ")}`,
    );
  }
  out.push(`CHART ${JSON.stringify(text?.chart ?? null)}`);
  const view = render(
    <MemoryRouter>
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <EditorPerformance
          trial={trial!}
          extras={data!.additionalTrials ?? []}
          slug="excel"
          text={text!}
          summary={text!.summary}
        />
      </AgentNativeI18nProvider>
    </MemoryRouter>,
  );
  const top = view.container.querySelector("#performance")!.children[1]!;
  for (const node of Array.from(top.querySelectorAll("p, li")))
    out.push(`TOP ${node.textContent}`);
  throw new Error(`\n@@RENDER@@\n${out.join("\n")}\n@@END@@`);
});
