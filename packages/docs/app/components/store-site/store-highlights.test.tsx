import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { assert, describe, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import { Highlights, stripHighlights } from "./store-highlights";
import { pageMeta, storeModMeta } from "./store-meta";
import { StoreModDetail } from "./store-mod-detail";
import { mods } from "./store-mods-data";
import { storeAppPage, storeModPage } from "./store-pages";
import { matchesSearch } from "./store-search";

describe("store Highlights and plain-text stripping", () => {
  it("strips ** markers cleanly for plain text", () => {
    expect(
      stripHighlights("**Offline design** with **clickable prototypes**."),
    ).toBe("Offline design with clickable prototypes.");
  });

  it("renders ** markers as highlighted strong elements in visible prose", () => {
    const html = renderToStaticMarkup(
      <Highlights text="Keep **important terms** readable." />,
    );
    expect(html).toContain("<strong");
    expect(html).toContain("important terms");
    expect(html).not.toContain("**");
  });

  it("renders Highlights in mod benefits prose without leaking **", () => {
    const mod = mods.find((entry) => entry.id === "figcraft-classic-tools");
    assert.isDefined(mod);
    const html = renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter>
          <StoreModDetail
            mod={mod}
            translated={{
              intro: "**Move the toolbar** to the top of the window.",
              points: ["**Layers and Assets** stay together on the left."],
              howTo: "Choose **View → Panels → Classic UI**.",
            }}
          />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    expect(html).toContain(">Move the toolbar</strong>");
    expect(html).toContain(">Layers and Assets</strong>");
    expect(html).toContain(">View → Panels → Classic UI</strong>");
    expect(html).not.toContain("**");
  });

  it("never leaks ** markers into SEO meta, JSON-LD, or search matching", () => {
    const meta = pageMeta(
      "**DesignCraft** · Free alternative",
      "**DesignCraft**",
      "**Lay out magazines** without a subscription.",
    );
    expect(JSON.stringify(meta)).not.toContain("**");
    expect(JSON.stringify(meta)).toContain("DesignCraft · Free alternative");
    expect(JSON.stringify(meta)).toContain(
      "Lay out magazines without a subscription.",
    );

    const mod = mods.find((entry) => entry.id === "figcraft-classic-tools");
    assert.isDefined(mod);
    const modMeta = storeModMeta(mod, undefined, true);
    expect(JSON.stringify(modMeta)).not.toContain("**");
    expect(storeModPage(mod).description).not.toContain("**");
    expect(
      storeAppPage({ id: "designcraft", name: "DesignCraft" }).description,
    ).not.toContain("**");

    expect(
      matchesSearch("offline prototypes", ["**Offline** **prototypes**"]),
    ).toBe(true);
  });
});
