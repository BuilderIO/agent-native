// @vitest-environment jsdom

import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, assert, expect, it, onTestFinished, vi } from "vitest";

import { SnackbarProvider } from "../website-redesign/ds/snackbar";
import { pictureCredit } from "./guides/picture-credits";
import { InstallCommand } from "./store-command";
import { StoreModDetail } from "./store-mod-detail";
import {
  hasModDetail,
  isModIndexable,
  modArtwork,
  modDetail,
} from "./store-mod-details";
import { modExample } from "./store-mod-examples";
import { installCommand } from "./store-mod-hosts";
import {
  ModHost,
  ModPromoGrid,
  ModRows,
  ModsBrowser,
  ReviewMods,
} from "./store-mods";
import {
  isReleasedMod,
  modCardPoster,
  modImage,
  modPicture,
  mods,
  modsForApp,
  modVideo,
} from "./store-mods-data";
import { StoreVideo } from "./store-video";

const page = vi.hoisted(() => ({ locale: "en-US" }));
vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => page,
  useT: () => (key: string, options?: { defaultValue?: string }) =>
    options?.defaultValue ?? key,
}));
afterEach(cleanup);

function findMod(id: string) {
  const mod = mods.find((entry) => entry.id === id);
  if (!mod) throw new Error(`Missing Store entry for ${id}`);
  return mod;
}

function missingFiles(images: string[]) {
  return images.filter(
    (image) =>
      !existsSync(
        resolve(import.meta.dirname, "../../../public" + image.split("?")[0]),
      ),
  );
}

it.each(mods.filter((mod) => hasModDetail(mod) && !installCommand(mod)))(
  "links $id to its host and exact Desktop entry",
  (mod) => {
    const { container } = render(
      <MemoryRouter>
        <StoreModDetail mod={mod} />
      </MemoryRouter>,
    );
    const heroes = container.querySelectorAll('article a img[loading="eager"]');
    // oracle-change: Merge shades keeps the instructions without a gallery, and
    // a clip that plays alone takes the place of the before and after pair.
    const bare = mod.id === "svgedit-merge-shades";
    const pictures = !modVideo(mod)?.alone && modDetail(mod)?.before ? 2 : 1;
    expect(heroes).toHaveLength(bare ? 0 : pictures);
    expect(
      screen.queryAllByText(/Choose Merge shades from the SVG-Edit menu/),
    ).toHaveLength(bare ? 1 : 0);
    for (const hero of heroes) {
      expect(hero.getAttribute("decoding")).toBe("async");
      expect(hero.closest("a")?.getAttribute("href")).toBe(
        hero.getAttribute("src"),
      );
      expect(
        hero.closest("a")?.querySelector('img[src^="/store-preview/icons/"]'),
      ).toBeNull();
    }
    const host = container.querySelector(
      `header a[href="/apps/store/${mod.app}/"]`,
    );
    expect(host?.textContent).toBeTruthy();
    expect(
      host
        ?.querySelector('img[src^="/store-preview/icons/"]')
        ?.getAttribute("alt"),
    ).toBe("");
    // oracle-change: a mod the Desktop release doesn't include yet has no Open link.
    expect(
      screen
        .queryByRole("link", {
          name: "openApp" in mod ? "store.open" : "store.openInAgentNative",
        })
        ?.getAttribute("href"),
    ).toBe(
      !isReleasedMod(mod)
        ? undefined
        : "openApp" in mod
          ? "agentnative-app://store/app/" + mod.app
          : "agentnative-app://store/mod/" + mod.id,
    );
    // oracle-change: The note about simulated audio is gone. The new pictures show the whole editor with narration files that play.
    const narration = ["", "-after"].map((step) =>
      modPicture(`hyperframes-linked-narration${step}`),
    );
    const shown = [...heroes].map((hero) => hero.getAttribute("src") ?? "");
    const expected =
      mod.id === "hyperframes-linked-narration"
        ? narration
        : shown.filter((src) => !narration.includes(src));
    expect(shown).toEqual(expected);
  },
);

it.each(mods.filter((mod) => installCommand(mod)))(
  "gives $id a command to copy and no way into Desktop, on phones too",
  async (mod) => {
    const command = "npx an-mod@latest " + mod.app + " " + mod.id;
    const writeText = vi.fn().mockResolvedValue(undefined);
    const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const agent = vi
      .spyOn(navigator, "userAgent", "get")
      .mockReturnValue("iPhone Mobile");
    try {
      const { container } = render(
        <SnackbarProvider>
          <MemoryRouter>
            <StoreModDetail mod={mod} />
            <ModHost mod={mod} />
          </MemoryRouter>
        </SnackbarProvider>,
      );
      expect(container.querySelector("header code")?.textContent).toBe(
        "$ " + command,
      );
      fireEvent.click(screen.getByRole("button", { name: "common.copyCode" }));
      await screen.findByText("common.copied");
      expect(writeText).toHaveBeenCalledWith(command);
      expect(
        container.querySelector(
          'a[href^="agentnative-app:"], a[href*="/download"]',
        ),
      ).toBeNull();
      expect(screen.queryByText("store.modDetail.get")).toBeNull();
      expect(screen.queryByText("downloadPage.makeMod")).toBeNull();
    } finally {
      agent.mockRestore();
      if (original) Object.defineProperty(navigator, "clipboard", original);
      else Reflect.deleteProperty(navigator, "clipboard");
    }
  },
);

it("says what a mod needs under its command and nothing when it has no such line", () => {
  const line =
    "Mac only. Needs Xcode Command Line Tools, Node.js 22.18 or newer, Git and 12 GB free. The first install takes about 5 minutes.";
  for (const id of ["vscode-canvas", "vscode-live-component"]) {
    const { container, unmount } = render(
      <SnackbarProvider>
        <MemoryRouter>
          <StoreModDetail mod={findMod(id)} />
        </MemoryRouter>
      </SnackbarProvider>,
    );
    expect(
      container.querySelector('header [role="group"] + p')?.textContent,
    ).toBe(
      id === "vscode-canvas"
        ? line
        : line + " Works with React projects that use Vite.",
    );
    unmount();
  }
  const workbench = render(
    <SnackbarProvider>
      <MemoryRouter>
        <StoreModDetail mod={findMod("vscode-agent-workbench")} />
      </MemoryRouter>
    </SnackbarProvider>,
  );
  expect(
    workbench.container.querySelector('header [role="group"] + p')?.textContent,
  ).toContain("Chat needs your own agent, and most need you to sign in.");
  workbench.unmount();
  const bare = render(
    <SnackbarProvider>
      <InstallCommand command="npx an-mod@latest ghostty example" />
    </SnackbarProvider>,
  );
  expect(bare.container.querySelector("code")).toBeTruthy();
  expect(bare.container.querySelector("p")).toBeNull();
  bare.unmount();
  const desktop = render(
    <MemoryRouter>
      <StoreModDetail mod={findMod("ghostty-toggle-tabs")} />
    </MemoryRouter>,
  );
  expect(desktop.container.querySelector("header")?.textContent).not.toContain(
    "Mac only",
  );
});

it("names VS Code as Canvas's app without linking to VS Code (OSS) and credits its photographs", () => {
  const { container } = render(
    <SnackbarProvider>
      <MemoryRouter>
        <StoreModDetail mod={findMod("vscode-canvas")} />
      </MemoryRouter>
    </SnackbarProvider>,
  );
  expect(container.querySelector("header")?.textContent).toContain("VS Code");
  expect(container.querySelector("header a")).toBeNull();
  expect(container.innerHTML).not.toContain("/apps/store/");
  expect(container.textContent).toContain(
    "Photos: Point Montara, Heceta Head and Point Arena lighthouses. Carol M. Highsmith Archive, Library of Congress, Prints and Photographs Division. Cropped, darkened and lettered.",
  );
});

it("offers View mod for Explode layers and Get mod for FigCraft's other mods", () => {
  render(
    <MemoryRouter>
      <ReviewMods appId="figcraft" />
    </MemoryRouter>,
  );
  expect(
    screen.getAllByText("View mod").map((link) => link.getAttribute("href")),
  ).toEqual(["/apps/mods/figcraft-explode-layers/"]);
  expect(screen.getAllByText("Get mod")).toHaveLength(
    modsForApp("figcraft").length - 1,
  );
});

it("shows NoteCraft's mods without Get buttons or an invitation to install", () => {
  render(
    <MemoryRouter>
      <ReviewMods appId="notecraft" />
    </MemoryRouter>,
  );
  expect(screen.getAllByText("View mod")).toHaveLength(2);
  expect(screen.queryByText("Get mod")).toBeNull();
  expect(screen.queryByRole("link", { name: "make your own" })).toBeNull();
});

it("plays Darkroom in the main image slot and keeps its poster link separate from pause", () => {
  const mod = findMod("photocraft-darkroom");
  const { container } = render(
    <MemoryRouter>
      <StoreModDetail mod={mod} />
    </MemoryRouter>,
  );
  const detail = modDetail(mod);
  assert(detail);
  const videos = container.querySelectorAll("article video");
  expect(videos).toHaveLength(1);
  expect(
    container.querySelectorAll(`img[src="${detail.screenshot}"]`),
  ).toHaveLength(1);
  const player = videos[0]?.parentElement?.parentElement;
  expect(player?.querySelector("a")?.getAttribute("href")).toBe(
    detail.screenshot,
  );
  expect(player?.querySelector("button")).toBeTruthy();
  expect(player?.querySelector("a button")).toBeNull();
  const poster = `img[src="${detail.screenshot}"]`;
  expect(player?.querySelector(poster)?.getAttribute("loading")).toBe("eager");

  const tile = render(
    <MemoryRouter>
      <ModPromoGrid list={[mod]} />
    </MemoryRouter>,
  );
  expect(tile.container.querySelector(poster)?.getAttribute("loading")).toBe(
    "lazy",
  );
});

it("says under the Tag your agent clip that it is sped up", () => {
  const { container } = render(
    <SnackbarProvider>
      <MemoryRouter>
        <StoreModDetail mod={findMod("ghostty-tag-agent")} />
      </MemoryRouter>
    </SnackbarProvider>,
  );
  const note = screen.getByText("Typing and waiting are sped up.");
  expect(note.parentElement?.querySelector("video")).toBe(
    container.querySelector("article video"),
  );
});

const galleries = mods.flatMap((mod) => {
  const detail = modDetail(mod);
  // oracle-change: a clip that plays alone takes the place of the thumbnails.
  return detail && "id" in detail && detail.secondary && !modVideo(mod)?.alone
    ? [{ mod, detail, second: detail.secondary }]
    : [];
});
it.each(galleries)(
  "switches $mod.id screenshots and opens the selected original",
  ({ mod, detail, second }) => {
    render(
      <MemoryRouter>
        <StoreModDetail mod={mod} />
      </MemoryRouter>,
    );

    expect(missingFiles([second.screenshot])).toEqual([]);
    const primary = screen.getByRole("button", { name: detail.alt });
    const next = screen.getByRole("button", { name: second.alt });
    fireEvent.click(next);
    expect(next.getAttribute("aria-pressed")).toBe("true");
    expect(
      screen.getByRole("link", { name: second.alt }).getAttribute("href"),
    ).toBe(second.screenshot);
    fireEvent.click(primary);
    expect(primary.getAttribute("aria-pressed")).toBe("true");
    expect(
      screen.getByRole("link", { name: detail.alt }).getAttribute("href"),
    ).toBe(detail.screenshot);
  },
);
it.each([
  ["figcraft-compare-gaps", "openpencil-spacing-guides"],
  ["figcraft-merge-shades", "openpencil-merge-shades"],
  ["figcraft-simulate-colorblindness", "openpencil-simulate-colorblindness"],
  ["figcraft-stress-test-text", "openpencil-stress-test-text"],
])("links %s and %s in both directions", (first, second) => {
  for (const [from, to] of [
    [first, second],
    [second, first],
  ] as const) {
    const view = render(
      <MemoryRouter>
        <StoreModDetail mod={findMod(from)} />
      </MemoryRouter>,
    );
    expect(
      view.container.querySelector(`a[href="/apps/mods/${to}/"]`),
    ).toBeTruthy();
    view.unmount();
  }
});

it("compares the selected mod and hands its public ID to Desktop", () => {
  const mod = findMod("figcraft-classic-tools");
  render(
    <MemoryRouter
      initialEntries={[
        "/apps/mods/figcraft-classic-tools/?install=true&app=mail",
      ]}
    >
      <StoreModDetail mod={mod} />
    </MemoryRouter>,
  );
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Classic UI",
  );
  expect(
    screen
      .getByRole("link", { name: "store.openInAgentNative" })
      .getAttribute("href"),
  ).toBe("agentnative-app://store/mod/figcraft-classic-tools");
  expect(screen.getByText(/View → Panels/)).toBeTruthy();
  const shots = () =>
    screen.getAllByRole("img").map((img) => img.getAttribute("src"));
  // oracle-change: Both images are visible together, so tab selection and focus no longer apply.
  expect(shots()).toEqual([
    modPicture("figcraft-classic-tools-before"),
    modPicture("figcraft-classic-tools"),
  ]);
});

it("keeps unillustrated listings and incomplete comparisons out of search", () => {
  const iconOnly = findMod("appflowy-assistant");
  expect(hasModDetail(iconOnly)).toBe(false);
  const illustrated = mods.filter(hasModDetail);
  expect(illustrated.map((mod) => mod.id)).toEqual(
    expect.arrayContaining([
      "figcraft-classic-tools",
      "pdfcraft-compare-ocr",
      "hyperframes-linked-narration",
    ]),
  );
  for (const mod of illustrated) {
    const detail = modDetail(mod);
    if (!detail) throw new Error(`Missing detail for ${mod.id}`);
    const images = [detail.screenshot];
    if ("id" in detail) {
      if (detail.before) images.push(detail.before.screenshot);
    } else {
      images.push(detail.before);
    }
    expect(detail.workflow.length).toBeGreaterThan(0);
    expect("id" in detail ? detail.alt : detail.before).toBeTruthy();
    expect(new Set(images).size).toBe(images.length);
    expect(missingFiles(images)).toEqual([]);
    expect(isModIndexable(mod)).toBe(
      // oracle-change: SVG-Edit still needs verification with its catalog image alone.
      images.length === 1
        ? mod.id !== "svgedit-merge-shades"
        : !!detail.verifiedInApp,
    );
  }
  expect(isModIndexable(findMod("hyperframes-linked-narration"))).toBe(false);
});

function renderListing(id: string) {
  const selected = findMod(id);
  render(
    <MemoryRouter>
      <ModsBrowser
        term=""
        selected={selected}
        appId={selected.app}
        action={() => null}
      />
    </MemoryRouter>,
  );
  return screen
    .getByRole("article")
    .querySelector('a[href^="/store-preview/mods/"]');
}

// oracle-change: the batch clip now plays in the listing, so the responsive
// pair of screenshots no longer shows there.
it("plays the batch clip in place of its screenshots in the listing", () => {
  const prefix = "/store-preview/mods/squoosh-batch-compression-";
  renderListing("squoosh-batch-compression");
  const article = screen.getByRole("article");
  expect(article.querySelectorAll("video")).toHaveLength(1);
  expect(article.querySelector("picture source")).toBeNull();
  const poster = modVideo(findMod("squoosh-batch-compression"))?.alone?.poster;
  expect(article.querySelector(`img[src="${poster}"]`)).toBeTruthy();
  for (const name of ["narrow.webp", "wide.webp"]) {
    expect(article.querySelector(`img[src="${prefix + name}"]`)).toBeNull();
  }
});

it("pairs the Classic toolbar close-up with a populated editor", () => {
  const listing = renderListing("figcraft-classic-tools");
  expect(
    Array.from(listing?.querySelectorAll("img") ?? [], (image) =>
      image.getAttribute("src"),
    ),
  ).toEqual([
    modPicture("figcraft-classic-tools"),
    modPicture("figcraft-classic-tools"),
  ]);
});

it.each([
  [
    "excalidraw-slides",
    "Photo: Carol M. Highsmith Archive, Library of Congress",
    "https://www.loc.gov/item/2011630359/",
  ],
])("credits the photos under the still picture of %s", (id, text, link) => {
  const mod = findMod(id);
  const { container } = render(
    <MemoryRouter>
      <StoreModDetail mod={mod} />
    </MemoryRouter>,
  );
  const picture = container.querySelector(`a[href="${modImage(mod)}"]`);
  const credit = picture?.nextElementSibling;
  expect(credit?.textContent).toBe(text);
  expect(credit?.querySelector("a")?.getAttribute("href")).toBe(link);
});

const credited = mods.flatMap((mod) => {
  const picture = modDetail(mod)?.screenshot.split("?")[0] ?? "";
  const credit = pictureCredit(picture);
  return credit && !modVideo(mod)?.alone ? [{ id: mod.id, credit }] : [];
});

it("covers the credit under a clip and under a still", () => {
  expect(credited.map(({ id }) => id)).toEqual(
    expect.arrayContaining(["vscode-canvas", "excalidraw-slides"]),
  );
});

it.each(credited)("shows the photo credit of $id once", ({ id, credit }) => {
  const { container } = render(
    <SnackbarProvider>
      <MemoryRouter>
        <StoreModDetail mod={findMod(id)} />
      </MemoryRouter>
    </SnackbarProvider>,
  );
  expect(container.textContent.split(credit.maker)).toHaveLength(2);
});

// These two mods have no page of their own, so the list is the only place for a credit.
it.each([
  [
    "squoosh-batch-compression",
    "Photos: snapdragons, Carol M. Highsmith Archive, Library of Congress, Prints and Photographs Division; mountain by Tingwei Zhang on Unsplash. Both cropped. Butterfly drawn by us.",
  ],
  ["mail-split-pane", undefined],
])("credits the clip the mods list shows for %s", (id, text) => {
  renderListing(id);
  const credit = screen.getByRole("article").querySelector("bdi");
  expect(credit?.textContent).toBe(text);
});

it("credits the photo under the excalidraw-dark clip", () => {
  render(
    <MemoryRouter>
      <StoreModDetail mod={findMod("excalidraw-dark")} />
    </MemoryRouter>,
  );
  const link = screen.getByRole("link", {
    name: "Carol M. Highsmith Archive, Library of Congress",
  });
  expect(link.getAttribute("href")).toBe(
    "https://www.loc.gov/item/2011630359/",
  );
  expect(link.parentElement?.textContent).toContain(
    "Photo: Point Montara Lighthouse, Montara, California.",
  );
});

it("frames feature close-ups within the original Store captures", () => {
  const featured = mods.filter((mod) => modArtwork(mod));
  expect(featured.length).toBeGreaterThanOrEqual(7);
  const { container } = render(
    <MemoryRouter>
      <ModPromoGrid list={featured} />
    </MemoryRouter>,
  );
  for (const mod of featured) {
    const art = modArtwork(mod);
    if (!art) throw new Error(`Missing artwork for ${mod.id}`);
    const { focus, width, height, screenshot } = art;
    // oracle-change: a card with a clip that plays alone shows the clip's still.
    const image = modVideo(mod)?.alone ? modCardPoster(mod) : screenshot;
    expect(container.querySelector(`img[src="${image}"]`)).toBeTruthy();
    expect(missingFiles([screenshot])).toEqual([]);
    const origins = [focus.after, focus.before ?? focus.after];
    for (const [x, y] of origins) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + focus.width).toBeLessThanOrEqual(width);
      expect(y + focus.height).toBeLessThanOrEqual(height);
    }
  }
});

const aloneMods = mods.filter((mod) => modVideo(mod)?.alone);
const withPage = aloneMods.filter((mod) => {
  const detail = modDetail(mod);
  return !!detail && "id" in detail;
});

// oracle-change: Batch and Today three have no page of their own, so only their
// listings and cards play the clip.
it("gives every clip that plays alone a page, except Batch and Today three", () => {
  expect(
    aloneMods.filter((mod) => !withPage.includes(mod)).map((mod) => mod.id),
  ).toEqual(["squoosh-batch-compression", "super-productivity-focus3"]);
});

it.each(withPage.map((mod) => mod.id))(
  "plays the %s clip alone over its finished result",
  (id) => {
    const mod = findMod(id);
    const detail = modDetail(mod);
    const clip = modVideo(mod);
    if (!detail || !("id" in detail) || !clip?.alone) throw new Error(id);
    const { container } = render(
      <SnackbarProvider>
        <MemoryRouter>
          <StoreModDetail mod={mod} />
        </MemoryRouter>
      </SnackbarProvider>,
    );
    expect(container.querySelectorAll("article video")).toHaveLength(1);
    expect(container.querySelector("figcaption")).toBeNull();
    // oracle-change: a mod installed by command has its install box in the header, which is a group too.
    expect(
      [...container.querySelectorAll('[role="group"]')].filter(
        (group) => !group.closest("header"),
      ),
    ).toEqual([]);
    const pictures = [detail.before, detail.secondary, detail].flatMap(
      (frame) => (frame ? [frame.screenshot] : []),
    );
    expect(
      pictures.filter((src) => container.querySelector(`img[src="${src}"]`)),
    ).toEqual([]);
    const still = screen.getByAltText(clip.alone.alt);
    expect(still.getAttribute("src")).toBe(clip.alone.poster);
    expect(still.getAttribute("loading")).toBe("eager");
    const credit = pictureCredit(clip.src.split("?")[0] ?? "");
    expect(!credit || container.textContent.includes(credit.maker)).toBe(true);
  },
);

it.each(aloneMods.map((mod) => mod.id))(
  "shows the %s clip's small still on cards and rows",
  (id) => {
    const mod = findMod(id);
    const small = modCardPoster(mod) ?? "";
    expect(small).toContain("-800.webp?v=");
    expect(missingFiles([small])).toEqual([]);
    for (const list of [
      <ModPromoGrid key="cards" list={[mod]} />,
      <ModRows key="rows" list={[mod]} thumbnails />,
    ]) {
      const { container: shelf } = render(<MemoryRouter>{list}</MemoryRouter>);
      expect(
        shelf
          .querySelector("video")
          ?.parentElement?.parentElement?.querySelector("img")?.src,
      ).toContain(small);
      expect(shelf.querySelector(`img[src="${modImage(mod)}"]`)).toBeNull();
    }
  },
);

it.each([
  "ghostty-toggle-tabs",
  "univer-match-names",
  "univer-unpivot-columns",
])("shows the verified pair for %s at its natural dimensions", (id) => {
  const mod = findMod(id);
  const detail = modDetail(mod);
  if (!detail || !("id" in detail) || !detail.before) throw new Error(id);
  render(
    <MemoryRouter>
      <StoreModDetail mod={mod} />
    </MemoryRouter>,
  );
  for (const [step, frame] of [
    ["before", detail.before],
    ["after", detail],
  ] as const) {
    const image = screen.getByAltText(frame.alt);
    expect(
      image.closest("figure")?.querySelector("figcaption")?.textContent,
    ).toBe("store.modDetail." + step);
    expect(image.getAttribute("src")).toBe(frame.screenshot);
    expect(image.getAttribute("width")).toBe(String(frame.width));
    expect(image.getAttribute("height")).toBe(String(frame.height));
  }
});

it.each([
  "Paste table",
  "PASTE-TABLE",
  "excalidraw paste table",
  "Tidy diagram",
  "Merge shades",
])("puts the named mod first for %s", (term) => {
  render(
    <MemoryRouter>
      <ModsBrowser
        term={term}
        appId="all"
        selected={undefined}
        action={() => null}
      />
    </MemoryRouter>,
  );
  const first = screen.getAllByRole("link").at(0);
  assert.isDefined(first);
  expect(first.textContent).toMatch(
    term === "Merge shades"
      ? /^Merge shades/
      : term === "Tidy diagram"
        ? /^Tidy diagram/
        : /^Paste table/,
  );
});

it("copies tab-separated cells from the Paste table example", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
  try {
    const mod = findMod("excalidraw-paste-table");
    render(
      <MemoryRouter>
        <StoreModDetail mod={mod} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Paste table",
    );
    expect(screen.getByRole("table").querySelectorAll("tr")).toHaveLength(5);
    fireEvent.click(screen.getByRole("button", { name: "Copy sample data" }));
    await screen.findByText("Copied");
    expect(writeText).toHaveBeenCalledWith(modExample(mod.id, "en-US")?.sample);
    expect(writeText.mock.calls[0]?.[0]).toContain(
      "Mobile search\tLeon\tMay 09",
    );
  } finally {
    if (original) Object.defineProperty(navigator, "clipboard", original);
    else Reflect.deleteProperty(navigator, "clipboard");
  }
});

it.each(["zed-open-workspace", "zed-compare-syntax"])(
  "preserves the indentation of %s examples",
  (id) => {
    const mod = findMod(id);
    const { container } = render(
      <MemoryRouter>
        <StoreModDetail mod={mod} />
      </MemoryRouter>,
    );
    expect(container.querySelector("pre code")?.textContent).toBe(
      modExample(mod.id, "en-US")?.sample,
    );
    expect(screen.queryByRole("table")).toBeNull();
  },
);

it("shows the code that the translated steps mention", () => {
  onTestFinished(() => {
    page.locale = "en-US";
  });
  page.locale = "ar-SA";
  const mod = findMod("excalidraw-insert-equation");
  const example = modExample(mod.id, "en-US");
  const { container } = render(
    <MemoryRouter>
      <StoreModDetail mod={mod} />
    </MemoryRouter>,
  );
  const code = container.querySelectorAll("pre");
  expect(Array.from(code, (item) => item.textContent)).toEqual([
    example?.sample,
  ]);
  expect(code[0]?.dir).toBe("ltr");
  expect(container.textContent).not.toContain(example?.heading);
  expect(screen.queryByRole("button", { name: "Copy code" })).toBeNull();
});

it("keeps the equation and its copy button with the steps that mention it", () => {
  const mod = findMod("excalidraw-insert-equation");
  const { container } = render(
    <MemoryRouter>
      <StoreModDetail mod={mod} />
    </MemoryRouter>,
  );
  const code = container.querySelectorAll("pre");
  const button = screen.getByRole("button", { name: "Copy code" });
  const steps = code[0]?.closest("section");
  expect(code).toHaveLength(1);
  expect(steps?.textContent).toContain("with the sample below");
  expect(steps?.contains(button)).toBe(true);
  expect(steps?.textContent).not.toContain("variance");
  expect(container.textContent).toContain("Turn it into the variance formula");
});

it.each([720, 800])(
  "reserves the 1280 by %i clip before loading media",
  (height) => {
    const { container } = render(
      <StoreVideo
        clip={{ src: "/clip.mp4", width: 1280, height }}
        poster="/still.webp"
        alt="History wipe"
      />,
    );
    const video = container.querySelector("video");
    // oracle-change: the video sits in a layer that clips it to the frame.
    const frame = video?.parentElement?.parentElement;
    expect(Number.parseFloat(frame?.style.aspectRatio ?? "")).toBeCloseTo(
      1280 / height,
    );
    expect(video?.getAttribute("src")).toBeNull();
    expect(video?.preload).toBe("none");
    expect(video?.loop).toBe(true);
    expect(video?.muted).toBe(true);
    expect(video?.playsInline).toBe(true);
    expect(video?.controls).toBe(false);
    expect(container.querySelector("img")?.getAttribute("src")).toBe(
      "/still.webp",
    );
    expect(container.querySelector("button")?.hidden).toBe(true);
  },
);
