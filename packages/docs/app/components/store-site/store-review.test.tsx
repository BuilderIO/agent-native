import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { assert, beforeAll, expect, it } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import enUS from "../../i18n/en-US";
import { guideScore } from "../../lib/alternatives-pages.server";
import { buildReviewPages } from "../../lib/store-review.server";
import { loader } from "../../routes/apps.reviews.$slug";
import { DOCS_LOCALES } from "../docs-locale";
import {
  reviewOriginal,
  reviews,
  reviewSections,
  reviewStudies,
} from "./guides";
import { highlightsFor } from "./guides/highlights";
import { inlineMarkdown, studyMarkdown } from "./guides/markdown";
import { GuideStudies, InlineText } from "./guides/studies";
import { reviewMedia } from "./guides/study-pictures";
import type { Inline } from "./guides/types";
import { appClip } from "./store-app-clips";
import { feedbackFor } from "./store-community-data";
import { questionsFor } from "./store-comparison-questions";
import { prices } from "./store-comparison-sources";
import { isReleased, storeApps } from "./store-content";
import { Prices } from "./store-guide-parts";
import { stripHighlights } from "./store-highlights";
import { modIntro, modTarget } from "./store-mod-ideas";
import { offersMods } from "./store-mods-data";
import { listingGuides } from "./store-pages";
import { StoreReview } from "./store-review";
import { decodeHtml } from "./store-test-pages";

const siteUrl = "https://www.agent-native.com";
let pages: ReturnType<typeof buildReviewPages>;

beforeAll(() => {
  pages = buildReviewPages(guideScore, siteUrl);
});

// oracle-change: Two more comments report that Compositor wouldn’t open, so five reports count.
it("counts all five reports in Compositor’s feedback grade", () => {
  const report = loader({
    params: { slug: "compositor" },
    request: new Request(
      "https://www.agent-native.com/apps/reviews/compositor/",
    ),
  });
  assert("score" in report);
  expect(report.score.feedbackCount).toBe(5);
  expect(guideScore(report.score).values[4]).toBeCloseTo((100 * 2.5) / 5);
});

it.each(reviews)(
  "keeps $name scores, edition and evidence together",
  (review) => {
    const report = loader({
      params: { slug: review.id },
      request: new Request(siteUrl + review.path),
    });
    assert("score" in report);
    const original = reviewOriginal(review);
    const photos = review.original === "photoshop";
    const timed = report.trials.length > 0;
    expect(report.grid.apps).toEqual([review.name, original.name]);
    expect(
      report.grid.rows.every(
        (row) => row.values.length === 2 && row.sources.length === 2,
      ),
    ).toBe(true);
    expect(
      report.trials.every((t) => t.runs.some((run) => run.app === review.name)),
    ).toBe(true);
    const html = renderToStaticMarkup(
      <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
        <MemoryRouter initialEntries={[review.path]}>
          <StoreReview {...report} />
        </MemoryRouter>
      </AgentNativeI18nProvider>,
    );
    const shown = decodeHtml(html);
    const anchors = [...html.matchAll(/ id="(score-[^"]+)"/g)].map((m) => m[1]);
    expect(anchors).toEqual(["score-" + review.id]);
    for (const id of [
      "matrix",
      "reports",
      "development",
      "scoring",
      "prices",
      ...(timed ? ["performance"] : []),
      "file-compatibility",
    ])
      expect(html).toContain('id="' + id + '"');
    const listed = storeApps.some(({ id }) => id === review.id);
    // oracle-change: A held app has no download link until its fix ships.
    expect(html.includes('href="/download/#store=app/' + review.id + '"')).toBe(
      listed && isReleased(review.id),
    );
    expect(shown).not.toMatch(/Get is paused while|paused Get (for|because)/);
    // oracle-change: A review can bring its own matched pair of windows.
    // oracle-change: A review without a window can open with its app's clip instead.
    // oracle-change: Without a window, a product opens with the first picture its review shows.
    const pair = reviewMedia(review).windows;
    // oracle-change: The other app's window never stands alone, because one picture has no name under it.
    // oracle-change: An app's loop starts on its own first frame, in the place of its window.
    // oracle-change: A clip used in a story stays there, with a distinct opening still.
    const candidate = appClip(review);
    const inline = reviewSections(review).some(
      (story) =>
        story.kind !== "edit" &&
        story.clip &&
        story.clip.src === candidate?.src,
    );
    const clip = inline ? undefined : candidate;
    expect(reviewMedia(review).clip?.src).toBe(clip?.src);
    const windows = pair[0]
      ? pair.flatMap((shot, i) => (!i && clip?.poster) || (shot?.src ?? []))
      : [];
    const header = html.split("</header>").at(0);
    // oracle-change: A review can have no picture we may show, and then its heading has none.
    expect(header?.includes("aspect-[8/5]")).toBe(windows.length > 0);
    for (const src of windows) expect(header).toContain(src);
    for (const src of windows.slice(0, 1)) {
      const hero = html.split(">").find((tag) => tag.includes(`src="${src}"`));
      expect(hero).toContain('loading="eager"');
      // oracle-change: A window's sharper picture is decoded before it replaces the small one.
      expect(hero).toContain('decoding="sync"');
    }
    expect(shown).toContain(review.headline);
    const intro = html.split('id="interface"')[1]?.split("</p>")[0];
    expect(intro).toContain("<strong");
    expect(intro).not.toContain("**");
    expect(html).not.toContain("Show differences only");
    expect(shown).toContain(review.edition);
    expect(html.split("</header>")[0]).not.toContain(review.edition);
    expect(html.indexOf('id="recommendation"')).toBeGreaterThan(
      html.indexOf('id="reports"'),
    );
    // oracle-change: Reviews and guides share one section order.
    // oracle-change: Only installable mods appear in guides, including links to the shelf.
    const hasMods = offersMods(review.id);
    const order = [
      // oracle-change: T3 leads with switching workflows before the interface and feature matrix.
      ...(review.id === "t3"
        ? ["file-compatibility", "interface", "matrix"]
        : ["interface", "matrix", "file-compatibility"]),
      ...(timed ? ["performance"] : []),
      "prices",
      "reports",
      "development",
      "customization",
      // oracle-change: Mods are for apps in the Store.
      ...(hasMods ? ["mods"] : []),
      "recommendation",
      "questions",
      "related-guides",
      "scoring",
    ];
    expect(
      [...html.matchAll(/ id="([^"]+)"/g)]
        .map(([, id]) => id)
        .filter((id) => order.some((section) => section === id)),
    ).toEqual(order);
    // oracle-change: store-guide-links checks all fragment targets in every locale.
    const csv = decodeURIComponent(
      html.split("data:text/csv;charset=utf-8,")[1]?.split('"')[0] ?? "",
    );
    // oracle-change: Only a review with timings has a table to download.
    expect(csv.includes(review.name)).toBe(timed);
    const customization = html
      .split('id="customization"')[1]
      ?.split("</section>")[0];
    assert.isDefined(customization);
    // oracle-change: Mods are for apps in the Store, so other reviews never mention them.
    expect(customization.match(/href="#mods"/g) ?? []).toHaveLength(
      hasMods ? 1 : 0,
    );
    expect(
      customization.includes(
        `aria-label="Customize with mods · ${review.name}"`,
      ),
    ).toBe(hasMods);
    const mods = html.split('id="mods"').at(1)?.split("</section>").at(0);
    // The app’s icon is on the picture, not beside the mod’s name.
    expect(Boolean(mods)).toBe(hasMods);
    for (const title of mods?.split("<h3").slice(1) ?? [])
      expect(title.split("</h3>")[0]).not.toContain("src=");
    expect(mods?.includes(`href="/apps/mods/?app=${review.id}"`) ?? false).toBe(
      hasMods,
    );
    // oracle-change: Only source-editable hosts offer the agent prompt in reviews.
    const expectedModIntro =
      hasMods && modTarget(review.id)
        ? enUS.reviewMods.agent.replace("{{name}}", review.name)
        : modIntro(review.id, review.name);
    const modText = mods && decodeHtml(mods.replace(/<[^>]+>/g, ""));
    expect(Boolean(expectedModIntro)).toBe(hasMods);
    expect(modText?.includes(stripHighlights(expectedModIntro)) ?? false).toBe(
      hasMods,
    );
    const md = pages.find((r) => r.path === review.path)?.markdown;
    const { verdict } = review;
    for (const output of [html, md])
      for (const label of ["The good", "The bad"])
        expect(output?.includes(label)).toBe(Boolean(verdict));
    const prose = decodeHtml(html.replace(/<[^>]+>/g, ""));
    const words = verdict
      ? [verdict.intro, ...verdict.good, ...verdict.bad]
      : [];
    for (const text of words) {
      expect(prose).toContain(text.replaceAll("**", ""));
      expect(md).toContain(text);
    }
    // Without a verdict there’s no heading, so this holds for every review.
    expect(html.indexOf("The good")).toBeLessThan(
      html.indexOf('id="interface"'),
    );
    const quotes = highlightsFor(review.id);
    const cards = [review.name, original.name].flatMap((name, index) => {
      const item = feedbackFor(report, name);
      if (!item) return [];
      // oracle-change: Highlights replace only that app’s own quotes.
      if (index === 0 && quotes.length) return [true];
      for (const quote of item.quotes ?? []) {
        expect(prose).toContain(quote.text);
        expect(md).toContain(quote.text);
      }
      return [Boolean(item.quotes?.length)];
    });
    const section = html.split('id="reports"')[1]?.split("</section>")[0];
    assert(section);
    const layouts = [
      ...section.matchAll(
        /<div id="reports-[^"]+" class="([^"]*grid-cols-\[minmax[^"]*)"/g,
      ),
    ];
    expect(layouts).toHaveLength(cards.length);
    const columns = cards.every(Boolean) ? 3 : 2;
    for (const [, layout] of layouts) {
      assert(layout);
      expect(layout.match(/minmax\(/g)).toHaveLength(columns);
    }
    expect(section.includes('class="col-span-full min-w-0"')).toBe(
      columns === 2 && cards.some(Boolean),
    );
    expect(prose.includes("user report highlight")).toBe(quotes.length > 2);
    const leads = section.split('id="reports-' + review.id + '-more"')[0];
    assert.isDefined(leads);
    for (const kind of new Set(quotes.map((q) => q.kind))) {
      expect(
        quotes.some(
          (q) => q.kind === kind && leads.includes('href="' + q.url + '"'),
        ),
      ).toBe(true);
    }
    // oracle-change: The “In their words” heading is gone, so there is nothing left to count.
    expect(prose).not.toContain("**");
    for (const { text, url, source } of quotes) {
      expect(prose).toContain(text);
      expect(shown).toContain(`href="${url}"`);
      // oracle-change: Inline source links now carry the attribution in the Markdown title.
      expect(md).toContain(`[source](${url} ${JSON.stringify(source)})`);
    }
    expect(md).toContain(review.result);
    // oracle-change: While Get is paused, the Markdown page links to the app without offering it.
    expect(
      md?.includes(`[Get ${review.name}](/apps/store/${review.id}/)`),
    ).toBe(listed && isReleased(review.id));
    expect(md).toContain("### " + original.name + "\n\n- ");
    expect(md?.includes("## Performance")).toBe(timed);
    const related = html
      .split('id="related-guides"')[1]
      ?.split('id="scoring"')[0];
    assert.isDefined(related);
    expect(related).toContain(`href="/apps/alternatives/${review.original}/"`);
    for (const item of reviews.filter((r) => r.original === review.original)) {
      expect(related.includes(`href="${item.path}"`)).toBe(item !== review);
      expect(md?.includes(`](${siteUrl}${item.path})`)).toBe(item !== review);
    }
    for (const output of [html, md]) {
      // oracle-change: Both page types use the same two labels.
      // oracle-change: A product with only bug reports has no summary of what people love or miss.
      for (const [label, field] of [
        ["Users love", "love"],
        ["Users miss", "miss"],
      ] as const)
        // oracle-change: A page with no summary of that kind has no matches, which counts as zero.
        expect(
          output?.match(new RegExp(label + "\\b", "g")) ?? [],
        ).toHaveLength(
          [review.name, original.name].filter(
            (name) => feedbackFor(report, name)?.[field],
          ).length,
        );
    }
    const faq = questionsFor(review.id);
    assert.isDefined(faq);
    for (const [, , label, href] of faq) {
      const target = href.startsWith("#")
        ? siteUrl + review.path + href
        : new URL(href, siteUrl).href;
      expect(md).toContain(`[${label}](${target})`);
    }
    for (const [, , , href] of faq.filter(([, , , url]) =>
      url.startsWith("#"),
    )) {
      expect(html).toContain(`id="${href.slice(1)}"`);
    }
    const studies = reviewStudies(review);
    expect(studies.map(({ id }) => id)).toEqual(Object.keys(review.studies));
    for (const study of studies) {
      const text = study.kind === "edit" ? study.result : study.body;
      // oracle-change: Bold and paragraph breaks are HTML markup. Check every fragment and the original Markdown.
      for (const part of text.split(/\*\*|\n\n/)) expect(shown).toContain(part);
      expect(md).toContain(text);
      // oracle-change: A study can show its change in one clip instead of paired pictures, and then the page must carry the clip.
      const clip = study.kind === "images" ? study.clip : undefined;
      if (study.images.length === 0) {
        assert.isDefined(clip);
        expect(html).toContain(clip.poster);
      } else expect(study.images.length).toBeGreaterThan(1);
      expect(shown).toContain(study.heading);
      expect(md).toContain(study.heading);
      for (const credit of study.kind === "images"
        ? (study.credit ?? [])
        : []) {
        expect(shown).toContain(
          typeof credit === "string" ? credit : credit.text,
        );
      }
      for (const { src, alt } of study.images) {
        expect(html).toContain(src.split("/").at(-1));
        expect(shown).toContain(alt);
        expect(md).toContain(src);
      }
    }
    expect(html + md).not.toMatch(
      /Lake Day|Lake Night|jungle-|info-label|SPIN → PLAY/,
    );
    expect(md).not.toContain("undefined");
    for (const section of reviewSections(review)) {
      expect(html).toContain('id="' + section.id + '"');
      expect(md).toContain("## " + section.heading);
    }
    expect(html).not.toContain("Median read");
    if (!photos) return;

    expect(html).toContain("creativecommons.org/licenses/by/4.0/");
    const photo = review.id === "photocraft";
    // oracle-change: Photoshop now has a speed grade, so no score here is unfinished. Only the general explanation of the grades still says a score can change.
    expect(html).toContain("A score can still change when a missing grade");
    expect(md).not.toContain("the overall score can still change");
    // oracle-change: The teaser leads into paired workspaces, then one expandable speed chart before the verdict.
    expect(html).toContain(
      photo ? "photoshop-cutout.webp" : "riviera-photoshop.webp",
    );
    // The review and the alternatives page read the same grade.
    const { score: overall, values } = guideScore(report.score);
    // oracle-change: Both template results and short Development records count. Compositor’s three reports now count toward Overall.
    // oracle-change: Both PhotoCraft and Compositor now include their Mac speed grades from the Photoshop test.
    const [features = null, , performance = null, , feedback = null] = values;
    assert(features !== null);
    expect(feedback).not.toBeNull();
    expect(overall).toBeCloseTo(
      (features * 35 +
        ((photo ? 16 : 10) / 19) * 1500 +
        1000 +
        (performance ?? 0) * 20 +
        (feedback ?? 0) * 20) /
        100,
    );
    expect(performance).not.toBeNull();
    expect(md).toContain("- Performance · ");
    expect(html).not.toContain(
      'href="/apps/alternatives/pixelmator/#performance"',
    );
    // oracle-change: The release-history sentence went with the old Development rule, so it is no longer asserted.
    expect(timed).toBe(true);
    expect(html + md).not.toMatch(
      /340 MB|four tenths|three times as long|Launch to Open dialog|Duplicate a layer|Save a layered PSD|Write PNG after Save/,
    );
    expect(html + md).not.toContain("large-psd.md");
  },
);
it("does not route unknown apps to a default review", () => {
  const result = loader({
    params: { slug: "unknown" },
    request: new Request("https://www.agent-native.com/apps/reviews/unknown/"),
  });
  assert("init" in result);
  expect(result.init?.status).toBe(404);
});

it("rejects an editor with no price in both the table and review Markdown", () => {
  const price = prices.Compositor;
  assert.isDefined(price);
  try {
    delete prices.Compositor;
    expect(() =>
      renderToStaticMarkup(<Prices names={["Photoshop", "Compositor"]} />),
    ).toThrow("Missing price for Compositor");
    expect(() => buildReviewPages(guideScore, siteUrl)).toThrow(
      "Missing price for Compositor",
    );
  } finally {
    prices.Compositor = price;
  }
});

it.each(reviews.filter(({ id }) => storeApps.some((app) => app.id === id)))(
  "links to the $name review only from English listings",
  (review) => {
    expect(listingGuides(review.id, "en-US").readingPath).toBe(review.path);
    for (const locale of DOCS_LOCALES.filter((id) => id !== "en-US")) {
      const links = listingGuides(review.id, locale);
      expect(links.review).toBeUndefined();
      // oracle-change: These listings lead with a different guide from the one their review uses.
      const guide =
        {
          dbeaver: "tableplus",
          filmcraft: "final-cut-pro",
          // oracle-change: Mail’s listing names Superhuman, and its new review compares it with Gmail.
          mail: "superhuman",
          openslide: "pitch",
          univer: "google-sheets",
          zed: "cursor",
        }[review.id] ?? review.original;
      // oracle-change: Typora compares only Zettlr and MarkText in every language.
      expect(links.readingPath).toBe(
        review.id === "stackedit" ? undefined : `/apps/alternatives/${guide}/`,
      );
    }
  },
);

it("shows quotes only for an app with both a good one and a bad one", () => {
  // oracle-change: Two of the four quotes were taken off the page, so one is left on each side.
  expect(highlightsFor("photocraft").map(({ kind }) => kind)).toEqual([
    "good",
    "bad",
  ]);
  expect(highlightsFor("notecraft")).toEqual([]);
  expect(highlightsFor("rustyfiles")).toEqual([]);
  expect(highlightsFor("unknown")).toEqual([]);
});

it("shows a study’s clip as a still with its credit", () => {
  const photocraft = reviews.find(({ id }) => id === "photocraft");
  assert.isDefined(photocraft);
  const study = reviewSections(photocraft).find(
    ({ id }) => id === "color-adjustments",
  );
  assert(study?.kind === "images" && study.clip);
  const { clip } = study;
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <GuideStudies studies={[study]} />
    </AgentNativeI18nProvider>,
  );
  expect(html).toContain(`src="${clip.poster}"`);
  expect(html.match(/<video/g)).toHaveLength(1);
  // The clip downloads only once it scrolls into view.
  expect(html).not.toContain(clip.src);
  // oracle-change: The outdated green band pictures are gone, so the clip stands alone.
  expect(html).not.toContain("hue-band-photoshop.png");
  expect(decodeHtml(html)).toContain("check the final image in Photoshop");
  const credit = "https://www.loc.gov/item/2011634320/";
  for (const page of [decodeHtml(html), studyMarkdown(study)])
    expect(page).toContain(credit);
});

it("shows a review’s own clip under its pictures, with its credit", () => {
  const review = reviews.find(({ id }) => id === "lightcraft");
  assert(review?.clip);
  const { clip, path } = review;
  const report = loader({
    params: { slug: review.id },
    request: new Request(siteUrl + path),
  });
  assert("score" in report);
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter initialEntries={[path]}>
        <StoreReview {...report} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  const part = decodeHtml(html)
    .split('id="interface"')[1]
    ?.split("</section>")[0];
  assert.isDefined(part);
  expect(part).toContain(`src="${clip.poster}"`);
  expect(part).not.toContain(clip.src);
  const page = pages.find((entry) => entry.path === path);
  // oracle-change: The clip shows several photos from one archive, so its link goes to the list of them.
  for (const text of [part, page?.markdown])
    expect(text).toContain("Carol M. Highsmith Archive, Library of Congress");
});

it("separates two links in a row and leaves a sentence with links alone", () => {
  const cursor = { text: "Cursor", href: "https://example.com/cursor" };
  const zed = { text: "Zed", href: "https://example.com/zed" };
  const text = (parts: Inline[]) =>
    renderToStaticMarkup(<InlineText parts={parts} />).replace(/<[^>]+>/g, "");
  expect(text([cursor, zed])).toBe("Cursor · Zed");
  expect(text(["See ", cursor, " and ", zed, "."])).toBe("See Cursor and Zed.");
  expect(inlineMarkdown([cursor, zed])).toBe(
    "[Cursor](https://example.com/cursor) · [Zed](https://example.com/zed)",
  );
});

it("shows a review's credits outside Sources and grading, and none when it has none", () => {
  const render = (id: string) => {
    const found = reviews.find((entry) => entry.id === id);
    assert.isDefined(found);
    const report = loader({
      params: { slug: id },
      request: new Request(siteUrl + found.path),
    });
    assert("score" in report);
    return decodeHtml(
      renderToStaticMarkup(
        <AgentNativeI18nProvider
          catalog={docsI18nCatalog}
          initialLocale="en-US"
        >
          <MemoryRouter initialEntries={[found.path]}>
            <StoreReview {...report} />
          </MemoryRouter>
        </AgentNativeI18nProvider>,
      ),
    );
  };
  const line = "The comparison picture shows LightCraft’s Mac app.";
  const lightcraft = render("lightcraft");
  expect(lightcraft.split(line)).toHaveLength(2);
  const credits = lightcraft.split('id="credits"')[1]?.split("</section>")[0];
  assert.isDefined(credits);
  expect(credits).toContain(line);
  const scoring = lightcraft.split('id="scoring"')[1]?.split('id="credits"')[0];
  assert.isDefined(scoring);
  expect(scoring).toContain("</details>");
  expect(scoring).not.toContain(line);
  const figcraft = render("figcraft");
  expect(figcraft).not.toContain("figcraft-resize-clip");
  expect(figcraft).not.toContain('id="credits"');
  // oracle-change: The moving cards now lead the page, with a static comparison in the story.
  expect(figcraft).toContain("figcraft-design-lead");
  expect(
    figcraft.split('id="trip-card-layout"')[1]?.split("</section>")[0],
  ).toContain("figcraft-cards-widths");
  const bare = reviews.find((entry) => !entry.credits);
  assert.isDefined(bare);
  expect(render(bare.id)).not.toContain('id="credits"');
});

it("says what the original costs once, above the review's price cards", () => {
  const review = reviews.find((entry) => reviewOriginal(entry).plans);
  assert.isDefined(review);
  const markdown = pages.find((entry) => entry.path === review.path)?.markdown;
  assert.isDefined(markdown);
  const { plans } = reviewOriginal(review);
  expect(markdown.split(plans)).toHaveLength(2);
  expect(markdown).toContain(`## What does it cost?\n\n${plans}\n\n`);
});

it("shows only the app gallery without a second column when hideOriginalGallery is set", () => {
  const found = reviews.find((entry) => entry.id === "mailcraft");
  assert.isDefined(found);
  const report = loader({
    params: { slug: "mailcraft" },
    request: new Request(siteUrl + found.path),
  });
  assert("score" in report);
  const { questions, ...props } = report;
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter initialEntries={[found.path]}>
        <StoreReview
          {...props}
          {...(questions && { questions })}
          review={{ ...report.review, hideOriginalGallery: true }}
        />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  const section = html.split('id="interface"')[1]?.split("</section>")[0];
  assert.isDefined(section);
  expect(section).toContain("MailCraft");
  expect(section).not.toContain("Microsoft Outlook</h3>");
  expect(section).not.toContain("notesui-outlook.webp");
  expect(section).not.toContain("md:grid-cols-2");
});

it("reserves workflow pictures for their examples and keeps the opening out of the gallery", () => {
  for (const review of reviews) {
    const { app, original, windows } = reviewMedia(review);
    const sources = [...app, ...original].map(
      (slide) => slide.src.split("?")[0],
    );
    const used = reviewSections(review).flatMap((study) => {
      const images =
        study.kind === "story"
          ? study.blocks.flatMap((block) =>
              "images" in block ? block.images : [],
            )
          : study.images;
      return images.map((image) => image.src.split("?")[0]);
    });
    expect(sources.filter((src) => used.includes(src))).toEqual([]);
    expect(new Set(sources).size).toBe(sources.length);
    expect(sources).not.toContain(
      (appClip(review)?.poster ?? windows[0]?.src)?.split("?")[0],
    );
    expect(sources).not.toContain(windows[1]?.src.split("?")[0]);
  }
});

function reviewEvidence(slug: string) {
  const report = loader({
    params: { slug },
    request: new Request(siteUrl + "/apps/reviews/" + slug + "/"),
  });
  assert("score" in report);
  const { questions, ...props } = report;
  const html = renderToStaticMarkup(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <MemoryRouter initialEntries={[report.review.path]}>
        <StoreReview {...props} {...(questions && { questions })} />
      </MemoryRouter>
    </AgentNativeI18nProvider>,
  );
  const md = pages.find((r) => r.path === report.review.path)?.markdown;
  assert.isDefined(md);
  return {
    // oracle-change: MailCraft’s Mac method and limits occupy adjacent paragraphs in HTML.
    outputs: [
      decodeHtml(html.replaceAll("</p><p>", " ").replace(/<[^>]+>/g, "")),
      md,
    ],
    trial: report.trials[0],
  };
}

it.each(["calendar", "super-productivity", "mailcraft"])(
  "uses the review’s own timing method for %s",
  (slug) => {
    const { outputs, trial } = reviewEvidence(slug);
    assert.isDefined(trial);
    for (const content of outputs) expect(content).toContain(trial.method);
  },
);
it("keeps the unverified desktop mailing path out of DesignCraft advice", () => {
  for (const content of reviewEvidence("designcraft").outputs) {
    expect(content).toContain("For personalized letters, use InDesign.");
    expect(content).not.toContain("desktop app for a mailing");
  }
});
it.each(["zen", "brave"])(
  "counts bookmarks in %s HTML and Markdown",
  (slug) => {
    for (const content of reviewEvidence(slug).outputs) {
      expect(content).toContain("20 of 20 bookmarks");
      expect(content).not.toContain("20 of 20 files");
      expect(content).not.toContain("A grade needs 10 files");
    }
  },
);
