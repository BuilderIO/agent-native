import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { assert, describe, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import enUS from "../../i18n/en-US";
import { reviewSections } from "./guides";
import { figcraft } from "./guides/apps/figcraft";
import { solidcraft } from "./guides/apps/solidcraft";
import { GuideStudies } from "./guides/studies";
import { AppDetail } from "./store-apps";
import { storeApps } from "./store-content";
import { Prices } from "./store-guide-parts";
import { Highlights, stripHighlights } from "./store-highlights";
import { listingText } from "./store-listing-copy";
import { pageMeta, storeModMeta } from "./store-meta";
import { StoreModDetail } from "./store-mod-detail";
import { ModRows } from "./store-mods";
import { mods, modsForApp } from "./store-mods-data";
import { buildStorePages, storeAppPage, storeModPage } from "./store-pages";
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

  it("places price immediately after the product name and Get after price in Prices", () => {
    const html = renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter>
          <Prices names={["DesignCraft", "Adobe InDesign"]} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    const namePos = html.indexOf(">DesignCraft<");
    const pricePos = html.indexOf(">Free<");
    const getPos = html.indexOf("Get DesignCraft");
    expect(namePos).toBeGreaterThan(-1);
    expect(pricePos).toBeGreaterThan(namePos);
    expect(getPos).toBeGreaterThan(pricePos);
  });

  it("omits the redundant corner host badge on StoreModDetail hero while preserving card/row badges", () => {
    const mod = mods.find((entry) => entry.id === "figcraft-classic-tools");
    assert.isDefined(mod);
    const detailHtml = renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter>
          <StoreModDetail mod={mod} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    expect(detailHtml).not.toContain("data-host-badge");

    const rowHtml = renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter>
          <ModRows list={[mod]} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    expect(rowHtml).toContain("data-host-badge");
  });

  // oracle-change: Keep questions aligned down the left edge across all illustrated stories.
  it("keeps both pictures on the right and their questions first in reading order", () => {
    const studies = reviewSections(figcraft).slice(0, 2);
    const [first, second] = studies;
    assert.isDefined(first);
    assert.isDefined(second);
    const html = renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter>
          <GuideStudies studies={studies} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    const firstHeading = html.indexOf(first.heading);
    const firstMedia = html.indexOf("mentor-queue-original");
    const secondHeading = html.indexOf(second.heading);
    const secondMedia = html.indexOf("figcraft-cards-widths");
    expect(firstHeading).toBeGreaterThanOrEqual(0);
    expect(firstHeading).toBeLessThan(firstMedia);
    expect(firstMedia).toBeLessThan(secondHeading);
    expect(secondHeading).toBeLessThan(secondMedia);
    expect(html).toContain("lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]");
    // oracle-change: Each pair now uses grid order and two sticky column wrappers.
    expect(html.match(/lg:self-stretch/g)).toHaveLength(4);
    expect(html).not.toContain("lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]");
  });

  it("keeps solo text-only stories stacked in the left column at the same width as illustrated stories", () => {
    // oracle-change: Exercise the solo layout independently of the revision clip.
    const first = reviewSections(solidcraft)[0];
    assert(first?.kind === "story");
    const studies = [{ ...first, clip: undefined }];
    const html = renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter>
          <GuideStudies studies={studies} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    const section = html
      .split('id="revise-a-part"')
      .at(1)
      ?.split("</section>")
      .at(0);
    assert.isDefined(section);
    expect(section).toContain("lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]");
    expect(section).toMatch(
      /<div class="grid min-w-0 content-start gap-3\.5"><h3[^>]*>Can I revise a part without redrawing it\?<\/h3><p/,
    );
  });

  it("prints the overview summary only once for posthog, calendar, mail, and open-webui", () => {
    for (const id of ["posthog", "calendar", "mail", "open-webui"]) {
      const app = storeApps.find((entry) => entry.id === id);
      assert.isDefined(app);
      const html = renderToStaticMarkup(
        <AgentNativeI18nProvider
          catalog={docsI18nCatalog}
          initialLocale="en-US"
        >
          <MemoryRouter>
            <AppDetail app={app} />
          </MemoryRouter>
        </AgentNativeI18nProvider>,
      );
      const overview = html
        .split('id="overview"')
        .at(1)
        ?.split("</section>")
        .at(0)
        ?.split('id="mods"')
        .at(0);
      assert.isDefined(overview);
      const plainSummary = stripHighlights(listingText(id, enUS.store).summary);
      const plainOverview = overview
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ");
      expect(plainOverview.split(plainSummary)).toHaveLength(2);
    }
  });

  // oracle-change: Connection requirements belong in setup.
  it("describes mods without an account prompt above Mods in listing Markdown and on notecraft/lightcraft web pages", () => {
    const pages = new Map(
      buildStorePages("true").map((page) => [page.path, page.markdown]),
    );
    for (const app of storeApps) {
      if (!modsForApp(app.id).length) continue;
      const md = pages.get(storeAppPage(app).path);
      assert.isDefined(md);
      const modsSection = md.split("## Mods\n\n").at(1) ?? "";
      const beforeBullets = modsSection.split("\n- ").at(0) ?? "";
      expect(beforeBullets).toContain("Agent-Native");
      expect(beforeBullets).not.toContain("AI account");
    }

    for (const id of ["notecraft", "lightcraft"]) {
      const app = storeApps.find((entry) => entry.id === id);
      assert.isDefined(app);
      const html = renderToStaticMarkup(
        <AgentNativeI18nProvider
          catalog={docsI18nCatalog}
          initialLocale="en-US"
        >
          <MemoryRouter>
            <AppDetail app={app} />
          </MemoryRouter>
        </AgentNativeI18nProvider>,
      );
      const modsSection =
        html.split('id="mods"').at(1)?.split("</section>").at(0) ?? "";
      expect(modsSection).toContain("Agent-Native");
      expect(modsSection).not.toContain("AI account");
      expect(modsSection.includes(enUS.store.getPaused)).toBe(
        id === "lightcraft",
      );
    }
  });
});
