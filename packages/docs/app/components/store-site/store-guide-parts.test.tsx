// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import {
  cleanup,
  fireEvent,
  render as testingRender,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import { alternativesGuide, originalGuide, reviews } from "./guides";
import {
  fileTableMarkdown,
  galleryMarkdown,
  studyMarkdown,
} from "./guides/markdown";
import { omnigraffle } from "./guides/originals/omnigraffle";
import { pictureCredit, slideCredits } from "./guides/picture-credits";
import { fullCredits } from "./guides/works";
import { alternatives } from "./store-alternatives-data";
import { AppCredits } from "./store-app-credits";
import { appPictures } from "./store-app-pictures";
import { apps } from "./store-content";
import { Credits, FileCompatibility } from "./store-guide-parts";
import {
  captionBasename,
  InterfaceGallery,
  visibleCaptions,
} from "./store-interface-gallery";
import { PictureCredit } from "./store-picture-credit";

afterEach(cleanup);

function render(ui: ReactNode) {
  return testingRender(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      {ui}
    </AgentNativeI18nProvider>,
  );
}

// oracle-change: A maker’s name stands alone, without a label.
it("links the maker of a picture on a translated page", async () => {
  const messages = await loadDocsMessages("fr-FR");
  if (!messages) throw new Error("Missing French messages");
  const view = render(
    <AgentNativeI18nProvider
      catalog={docsI18nCatalog}
      initialLocale="fr-FR"
      initialMessages={messages}
      persistPreference={false}
    >
      <PictureCredit src="/store-preview/guides/conductor/t3-phone.webp" />
    </AgentNativeI18nProvider>,
  );
  expect(view.container.textContent).toBe("T3 Tools");
  expect(
    view.getByRole("link", { name: "T3 Tools" }).getAttribute("href"),
  ).toBe("https://github.com/pingdotgg/t3code");
});

it("keeps the English part of a credit together on Arabic pages", async () => {
  const messages = await loadDocsMessages("ar-SA");
  if (!messages) throw new Error("Missing Arabic messages");
  const parts = (src: string) => {
    const { container } = render(
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale="ar-SA"
        initialMessages={messages}
        persistPreference={false}
      >
        <PictureCredit src={src} />
      </AgentNativeI18nProvider>,
    );
    return [container.textContent, container.querySelector("bdi")?.textContent];
  };
  expect(parts("/store-preview/guides/conductor/t3-phone.webp")).toEqual([
    "T3 Tools",
    "T3 Tools",
  ]);
  // oracle-change: CC0 pictures and made-up samples have no credit any more.
  const archive = "Carol M. Highsmith Archive, Library of Congress";
  expect(parts("/store-preview/guides/word/wordcraft-report-clip.mp4")).toEqual(
    [messages.store.modDetail.spedUp + " " + archive, archive],
  );
});

// oracle-change: The license has its own name, and the list ends with the full credits.
it("links each credited work and its license", () => {
  const view = render(
    <Credits
      items={[
        {
          text: "Kees",
          href: "/photo",
          license: { name: "CC BY 4.0", href: "/by-4" },
        },
        { text: "Icons: Ada", href: "/icons" },
        { text: "Clips were trimmed." },
      ]}
    />,
  );
  expect(view.getAllByRole("listitem").map((item) => item.textContent)).toEqual(
    ["Kees, CC BY 4.0", "Icons: Ada", "Clips were trimmed."],
  );
  expect(
    view.getAllByRole("link").map((item) => item.getAttribute("href")),
  ).toEqual(["/photo", "/by-4", "/icons", fullCredits]);
});

it.each([
  ["en-US", "Image from the publisher"],
  ["de-DE", "Bild vom Anbieter"],
] as const)(
  "attributes publisher images but not our captures in %s",
  async (locale, label) => {
    const messages = await loadDocsMessages(locale);
    if (!messages) throw new Error("Missing gallery messages");
    const owned = ["openai-skydive", "wispr-flow"].flatMap((slug) =>
      Object.values(alternativesGuide(slug)?.apps ?? {}).flatMap(
        (app) => app.slides ?? [],
      ),
    );
    expect(owned).toHaveLength(21);
    const openclaw = alternativesGuide("manus")?.apps.openclaw?.slides ?? [];
    expect(openclaw[0]?.src).toContain("openclaw-schedule.webp");
    const publisher = {
      src: "/publisher-example.webp",
      alt: "Publisher example",
      source: "https://www.ableton.com/en/press/",
    };
    const view = render(
      <AgentNativeI18nProvider
        catalog={docsI18nCatalog}
        initialLocale={locale}
        initialMessages={messages}
        persistPreference={false}
      >
        {[...owned, ...openclaw].map((slide) => (
          <InterfaceGallery key={slide.src} slides={[slide]} />
        ))}
        <InterfaceGallery slides={[publisher]} />
      </AgentNativeI18nProvider>,
    );
    expect(view.getByRole("link", { name: label }).getAttribute("href")).toBe(
      "https://www.ableton.com/en/press/",
    );
    expect(
      view.container.textContent.match(/Image from the publisher/g)?.length ??
        0,
    ).toBe(locale === "en-US" ? 1 : 0);
    expect(
      view.container.querySelectorAll(
        'figcaption a[href="https://openclaw.ai/"]',
      ),
    ).toHaveLength(2);
    expect(view.container.textContent).toContain("No AI model ran.");
  },
);

it("credits a picture’s author instead of calling it a publisher image", () => {
  const credit = {
    text: "Kees",
    href: "/photo",
    license: { name: "CC BY-SA 4.0", href: "/by" },
  };
  const slide = { src: "/a.webp", alt: "A heath", caption: "A heath." };
  const view = render(
    <InterfaceGallery slides={[{ ...slide, source: "/photo", credit }]} />,
  );
  // oracle-change: The label now says "Image from the publisher", because some of these pictures are illustrations.
  expect(view.queryByText("Image from the publisher")).toBeNull();
  expect(view.getByRole("link", { name: "Kees" }).getAttribute("href")).toBe(
    "/photo",
  );
  expect(view.getByRole("link", { name: "CC BY-SA 4.0" })).toBeTruthy();
});

it("shows a caption only for pictures that have one of their own", () => {
  const view = render(
    <InterfaceGallery
      slides={[
        { src: "/plan.webp", alt: "A plan", caption: "The plan is made up." },
        { src: "/menu.webp", alt: "A menu" },
      ]}
    />,
  );
  const words = () => view.container.querySelector("figcaption")?.textContent;
  expect(words()).toBe("The plan is made up.");
  fireEvent.click(view.getByRole("button", { name: "A menu" }));
  expect(words()).toBe("");
  expect(view.container.querySelector("a img")?.getAttribute("alt")).toBe(
    "A menu",
  );
});

it("keeps a picture in the text version when only its slide has a credit", () => {
  const slide = {
    src: "/tent.webp",
    alt: "A tent icon",
    caption: "We changed the colors.",
    credit: {
      text: "Ana",
      href: "/icon",
      license: { name: "CC BY 4.0", href: "/by-4" },
    },
  };
  expect(galleryMarkdown([slide])).toEqual([
    "[A tent icon](/tent.webp) · We changed the colors. · [Ana](/icon), [CC BY 4.0](/by-4)",
  ]);
  const { credit: _, ...uncredited } = slide;
  expect(galleryMarkdown([uncredited])).toEqual([]);
});

it("adds a caption to the text version only when the picture has one", () => {
  const src = "/store-preview/guides/chatgpt/chatgpt-photo.webp";
  const line = (caption?: string) =>
    galleryMarkdown([{ src, alt: "Menu", ...(caption && { caption }) }]).join();
  expect(line("The menu is made up.")).toContain(
    "[Menu](" + src + ") · The menu is made up. · ",
  );
  expect(line()).toContain("[Menu](" + src + ") · ");
  expect(line()).not.toContain("made up");
});

it("uses the Omni Group’s attribution once in each gallery caption", () => {
  const url = "https://www.omnigroup.com/omnigraffle";
  for (const slide of omnigraffle.slides) {
    const view = render(<InterfaceGallery slides={[slide]} />);
    expect(view.container.textContent.match(/Omni Group/g)).toHaveLength(1);
    expect(view.container.textContent).toContain(
      "Image courtesy of the Omni Group",
    );
    expect(
      within(view.container)
        .getByRole("link", { name: "Image courtesy of the Omni Group" })
        .getAttribute("href"),
    ).toBe(url);
    const [line = ""] = galleryMarkdown([slide]);
    expect(line.match(/Omni Group/g)).toHaveLength(1);
    expect(line).toContain("[Image courtesy of the Omni Group](" + url + ")");
    view.unmount();
  }
});

it("keeps the artist and updates the linked maker with the selected picture", () => {
  const slide = {
    src: "/store-preview/guides/chatgpt/chatgpt-photo.webp",
    alt: "Menu",
    caption: "Translated menu",
    source: "https://apps.apple.com/",
    credit: { text: "Photographer", href: "/photo" },
  };
  const view = render(
    <InterfaceGallery
      slides={[
        slide,
        { src: "/sample.webp", alt: "Sample", caption: "Our own" },
      ]}
    />,
  );
  expect(
    view.getByRole("link", { name: "Photographer" }).getAttribute("href"),
  ).toBe("/photo");
  expect(view.getByRole("link", { name: "OpenAI" }).getAttribute("href")).toBe(
    "https://apps.apple.com/us/app/chatgpt/id6448311069",
  );
  expect(view.queryByText("Image from the publisher")).toBeNull();
  fireEvent.click(view.getByRole("button", { name: "Sample" }));
  expect(view.queryByRole("link", { name: "OpenAI" })).toBeNull();
});

it("credits the same file once in a Markdown gallery and beside its comparison", () => {
  const image = {
    src: "/store-preview/guides/immich/faces-immich.webp",
    alt: "Faces",
    label: "Immich",
    width: 2200,
    height: 1349,
  };
  const slide = {
    ...image,
    caption: "People",
    credit: {
      text: "Photographer",
      href: "/photo",
      license: { name: "CC BY 4.0", href: "/by-4" },
    },
  };
  const gallery = galleryMarkdown([undefined, image, slide]);
  expect(gallery[0]).toContain("[Photographer](/photo), [CC BY 4.0](/by-4)");
  expect(gallery).toHaveLength(1);
  expect(gallery[0]).toContain("[Immich](https://immich.app/)");
  const story = studyMarkdown({
    kind: "story",
    id: "faces",
    heading: "Faces",
    blocks: [{ images: [image] }],
  });
  expect(story).toContain("[Immich](https://immich.app/)");
});

it("shows how each app did with the test files, before the text", () => {
  const table = {
    columns: ["Opens", "Looks right"],
    graded: 1,
    rows: [
      { app: "LibreOffice Calc", cells: [14, 0] },
      { app: "Univer Sheets", note: "Can’t open them." },
    ],
    caption: "Out of 20.",
  };
  const view = render(
    <FileCompatibility
      heading="Do files survive?"
      table={table}
      body="Some do."
      evidence={{ label: "Results", href: "/results" }}
    />,
  );
  const shown = view.getByRole("table");
  const rows = within(shown).getAllByRole("row").slice(1);
  expect(rows.map((row) => row.textContent)).toEqual([
    "LibreOffice CalcOpens14Looks right0",
    "Univer SheetsCan’t open them.",
  ]);
  expect(
    shown.compareDocumentPosition(view.getByText("Some do.")) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(fileTableMarkdown(table).split("\n")).toEqual([
    "| App | Opens | Looks right |",
    "| --- | --- | --- |",
    "| LibreOffice Calc | 14 | 0 |",
    "| Univer Sheets | Can’t open them. |  |",
    "",
    "Out of 20.",
  ]);
});

// A caption that carries a licence must not disappear with the caption:
// the licence has to show in the slide's own credit, in the shared picture
// credits, or the caption itself stays visible (see visibleCaptions).
// oracle-change: Gallery captions go offstage except the audited keep-visible set.
it("keeps every caption-carried licence visible somewhere on the page", () => {
  const licence =
    /(CC BY|\bMIT\b|\bGPL\b|Apache|Footage by|Music:|Photo by|Photos:)/;
  const slides = [
    ...alternatives.flatMap(({ slug }) => {
      const guide = alternativesGuide(slug);
      return guide
        ? [guide.original, ...Object.values(guide.apps)].flatMap(
            (product) => product.slides ?? [],
          )
        : [];
    }),
    ...alternatives.flatMap(({ slug }) => originalGuide(slug)?.slides ?? []),
    ...reviews.flatMap((review) => review.slides),
  ];
  const uncredited = slides
    .filter((slide) => slide.caption && licence.test(slide.caption))
    .filter(
      (slide) =>
        !slide.credit &&
        !pictureCredit(slide.src) &&
        !visibleCaptions.has(captionBasename(slide.src)),
    )
    .map((slide) => slide.src);
  expect(uncredited).toEqual([]);
});

// oracle-change: Store galleries show no text; every credited Store
// picture's credit is in the page's bottom credits list instead.
it("shows each credited Store picture's credit in the credits list", () => {
  const credited: string[] = [];
  for (const app of apps) {
    const pictures = appPictures(app);
    const expected = pictures.flatMap((picture) =>
      slideCredits(picture).credits.map(({ text }) => text),
    );
    if (!expected.length) continue;
    const view = render(<AppCredits pictures={pictures} />);
    fireEvent.click(view.getByRole("button", { name: "Image credits" }));
    const credits = view.getByRole("dialog");
    for (const maker of expected) expect(credits.textContent).toContain(maker);
    view.unmount();
    credited.push(...expected);
  }
  expect(credited.length).toBeGreaterThan(0);
});

// oracle-change: Captions stay offstage; switching pictures swaps the
// visible credit and attribution with the selected picture.
it("shows each switched picture's credit while captions stay offstage", () => {
  const view = render(
    <InterfaceGallery
      slides={[
        {
          src: "/store-preview/guides/ableton-live/ableton-live-main.webp",
          alt: "Session View",
          caption:
            "Ableton and Live are trademarks of Ableton AG, which has no connection to this guide.",
        },
        {
          src: "/store-preview/guides/word/wordcraft-report-clip.webp",
          alt: "Report",
          caption: "Made up report.",
        },
      ]}
    />,
  );
  const offstage = () =>
    [...view.container.querySelectorAll("figcaption .sr-only")].map(
      (element) => element.textContent,
    );
  expect(offstage().join(" ")).toContain("trademarks of Ableton AG");
  expect(view.getByRole("link", { name: "Ableton" })).toBeTruthy();
  fireEvent.click(view.getByRole("button", { name: "Report" }));
  expect(view.container.textContent).toContain(
    "Carol M. Highsmith Archive, Library of Congress",
  );
  expect(view.queryByRole("link", { name: "Ableton" })).toBeNull();
  expect(offstage().join(" ")).not.toContain("trademarks of Ableton AG");
  expect(offstage().join(" ")).toContain("Made up report.");
  fireEvent.click(view.getByRole("button", { name: "Session View" }));
  expect(view.getByRole("link", { name: "Ableton" })).toBeTruthy();
  expect(view.container.textContent).not.toContain(
    "Carol M. Highsmith Archive, Library of Congress",
  );
});
