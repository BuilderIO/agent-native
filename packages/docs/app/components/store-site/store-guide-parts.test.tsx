// @vitest-environment jsdom
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import {
  cleanup,
  fireEvent,
  render as testingRender,
  within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, assert, expect, it } from "vitest";

import { docsI18nCatalog, loadDocsMessages } from "../../i18n";
import { alternativesGuide, originalGuide, reviews } from "./guides";
import {
  fileTableMarkdown,
  galleryMarkdown,
  studyMarkdown,
} from "./guides/markdown";
import { omnigraffle } from "./guides/originals/omnigraffle";
import { pictureCredit } from "./guides/picture-credits";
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

it("keeps the maker link with a translated picture label", async () => {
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
  expect(view.container.textContent).toBe(
    messages.templateLanding.assets.imageCredits + " · T3 Tools",
  );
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
    messages.templateLanding.assets.imageCredits + " · T3 Tools",
    "T3 Tools",
  ]);
  expect(parts("/store-preview/apps/comfyui-butterfly.webp")).toEqual([
    messages.templateLanding.assets.imageCredits +
      " · Wilfredo Rodríguez (CC0)" +
      messages.store.resizedPreview,
    "Wilfredo Rodríguez (CC0)",
  ]);
  const clip =
    "Shop and prices made up. Product photos: Cleveland Museum of Art, CC0 (2018.261, 1982.5, 1955.40.1, 2022.168).";
  expect(
    parts("/store-preview/mods/openpencil-preview-breakpoints.mp4"),
  ).toEqual([clip, clip]);
});

it("links each credited work and its license", () => {
  const view = render(
    <Credits
      items={[
        { text: "Heath: Kees, CC BY 4.0", href: "/photo", license: "/by-4" },
        { text: "Icons: Ada", href: "/icons", license: "MIT" },
        { text: "Clips were trimmed." },
      ]}
    />,
  );
  expect(view.getAllByRole("listitem").map((item) => item.textContent)).toEqual(
    [
      "Heath: Kees, CC BY 4.0 · License",
      "Icons: Ada · MIT",
      "Clips were trimmed.",
    ],
  );
  expect(
    view.getAllByRole("link").map((item) => item.getAttribute("href")),
  ).toEqual(["/photo", "/by-4", "/icons"]);
});

it("credits a picture’s author instead of calling it a publisher image", () => {
  const credit = { text: "Kees, CC BY-SA 4.0", href: "/photo", license: "/by" };
  const slide = { src: "/a.webp", alt: "A heath", caption: "A heath." };
  const view = render(
    <InterfaceGallery slides={[{ ...slide, source: "/photo", credit }]} />,
  );
  // oracle-change: The label now says "Publisher image", because some of these pictures are illustrations.
  expect(view.queryByText("Publisher image")).toBeNull();
  expect(
    view.getByRole("link", { name: "Kees, CC BY-SA 4.0" }).getAttribute("href"),
  ).toBe("/photo");
  expect(view.getByRole("link", { name: "License" })).toBeTruthy();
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

it("says on the page and in the text version that AFFiNE’s plan is made up", () => {
  const slide = alternativesGuide("notion")?.apps.affine?.slides?.find(
    ({ src }) => src.includes("board-affine"),
  );
  assert.isDefined(slide);
  const view = render(<InterfaceGallery slides={[slide]} />);
  for (const text of [view.container.textContent, galleryMarkdown([slide])[0]])
    expect(text).toContain("The launch plan is made up.");
});

it("keeps a picture in the text version when only its slide has a credit", () => {
  const slide = {
    src: "/tent.webp",
    alt: "A tent icon",
    caption: "We changed the colors.",
    credit: { text: "Icon by Ana, CC0", href: "/icon", license: "/cc0" },
  };
  expect(galleryMarkdown([slide])).toEqual([
    "[A tent icon](/tent.webp) · We changed the colors. · [Icon by Ana, CC0](/icon) · /cc0",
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
      "Image courtesy of the Omni Group.",
    );
    expect(
      within(view.container)
        .getByRole("link", { name: "the Omni Group" })
        .getAttribute("href"),
    ).toBe(url);
    const [line = ""] = galleryMarkdown([slide]);
    expect(line.match(/Omni Group/g)).toHaveLength(1);
    expect(line).toContain("Image courtesy of [the Omni Group](" + url + ").");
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
  expect(view.queryByText("Publisher image")).toBeNull();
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
    credit: { text: "Photographer", href: "/photo", license: "CC BY 4.0" },
  };
  const gallery = galleryMarkdown([undefined, image, slide]);
  expect(gallery[0]).toContain("[Photographer](/photo) · CC BY 4.0");
  expect(gallery).toHaveLength(1);
  expect(gallery[0]).toContain("Picture: [Immich](https://immich.app/)");
  const story = studyMarkdown({
    kind: "story",
    id: "faces",
    heading: "Faces",
    blocks: [{ images: [image] }],
  });
  expect(story).toContain("Picture: [Immich](https://immich.app/)");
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
    ...reviews.flatMap((review) => review.slides ?? []),
  ];
  const uncredited = slides
    .filter((slide) => slide.caption && licence.test(slide.caption))
    .filter(
      (slide) =>
        !slide.credit?.text &&
        !pictureCredit(slide.src) &&
        !visibleCaptions.has(captionBasename(slide.src) ?? ""),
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
    const expected = pictures.flatMap((picture) => {
      const filed = pictureCredit(
        picture.clip?.src.split("?")[0] ?? picture.src,
      );
      const makers = [
        picture.credit?.text,
        filed &&
        (!picture.credit ||
          (filed.href
            ? filed.href !== picture.credit.href
            : filed.maker !== picture.credit.text))
          ? filed.maker
          : undefined,
      ];
      return makers.filter((maker) => maker !== undefined);
    });
    if (!expected.length) continue;
    const view = render(<AppCredits pictures={pictures} />);
    for (const maker of expected)
      expect(view.container.textContent).toContain(maker);
    view.unmount();
    credited.push(...expected);
  }
  expect(credited.length).toBeGreaterThan(0);
});

// oracle-change: The drawDB clip's credit line carries the made-up fact, so
// its caption stays offstage and the credit shows exactly once either way.
it("shows the drawDB credit line once, with or without a caption", () => {
  const slide = {
    src: "/store-preview/apps/drawdb-clip.webp",
    alt: "Database diagram",
  };
  const noCaption = render(<InterfaceGallery slides={[slide]} />);
  expect(noCaption.container.textContent).toContain(
    "Sample database made up by us.",
  );
  noCaption.unmount();
  const withCaption = render(
    <InterfaceGallery
      slides={[{ ...slide, caption: "The database is made up." }]}
    />,
  );
  const occurrences = withCaption.container.textContent?.split(
    "Sample database made up by us.",
  ).length;
  expect(occurrences).toBe(2);
  const offstage = [
    ...withCaption.container.querySelectorAll("figcaption .sr-only"),
  ]
    .map((element) => element.textContent ?? "")
    .join(" ");
  expect(offstage).toContain("The database is made up.");
});

// oracle-change: Switching pictures swaps the visible required line and
// credit with the selected picture; the previous picture's line clears.
it("shows each switched picture's required line and credit", () => {
  const view = render(
    <InterfaceGallery
      slides={[
        {
          src: "/store-preview/guides/pdfcraft-review/document-pdfcraft.webp",
          alt: "Document",
          caption:
            "PdfCraft for Mac. The pages come from NASA’s Earth at Night.",
          credit: {
            text: "“Earth at Night”, NASA",
            href: "https://www.nasa.gov/ebooks/earth-at-night/",
          },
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
      (element) => element.textContent ?? "",
    );
  expect(view.container.textContent).toContain("PdfCraft for Mac.");
  expect(offstage().join(" ")).not.toContain("PdfCraft for Mac.");
  expect(
    view.getByRole("link", { name: "“Earth at Night”, NASA" }),
  ).toBeTruthy();
  fireEvent.click(view.getByRole("button", { name: "Report" }));
  expect(view.container.textContent).toContain(
    "Carol M. Highsmith Archive, Library of Congress",
  );
  expect(view.container.textContent).not.toContain("Earth at Night");
  expect(view.container.textContent).not.toContain("PdfCraft for Mac.");
  expect(offstage().join(" ")).toContain("Made up report.");
  fireEvent.click(view.getByRole("button", { name: "Document" }));
  expect(view.container.textContent).toContain("PdfCraft for Mac.");
  expect(view.container.textContent).not.toContain(
    "Carol M. Highsmith Archive, Library of Congress",
  );
});
