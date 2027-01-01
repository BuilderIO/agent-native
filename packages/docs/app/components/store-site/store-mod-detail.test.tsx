// @vitest-environment jsdom

import { existsSync } from "node:fs";
import { resolve } from "node:path";

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, assert, expect, it, onTestFinished, vi } from "vitest";

import enUS from "../../i18n/en-US";
import { SnackbarProvider } from "../website-redesign/ds/snackbar";
import { pictureCredit } from "./guides/picture-credits";
import { TerminalInstall } from "./store-command";
import { withdrawnMods } from "./store-content";
import { stripHighlights } from "./store-highlights";
import { modBenefits } from "./store-mod-benefits";
import { StoreModDetail } from "./store-mod-detail";
import { isModIndexable, modDetail } from "./store-mod-details";
import { modExample } from "./store-mod-examples";
import { installCommand, needsTerminal } from "./store-mod-hosts";
import {
  ModHost,
  ModPromoGrid,
  ModRows,
  ModsBrowser,
  ReviewMods,
} from "./store-mods";
import { modName, modSummary } from "./store-mods-copy";
import {
  isReleasedMod,
  modCardPoster,
  modImage,
  modsForApp,
  modPoster,
  mods,
  modCardVideo,
  modVideo,
  publicMods,
} from "./store-mods-data";
import { StoreVideo } from "./store-video";

const page = vi.hoisted(() => ({ locale: "en-US" }));
vi.mock("@agent-native/core/client/i18n", async (original) => ({
  ...(await original<typeof import("@agent-native/core/client/i18n")>()),
  useLocale: () => page,
  useT:
    () => (key: string, options?: { defaultValue?: string; app?: string }) => {
      if (key === "store.modDetail.forApp" && options?.app)
        return enUS.store.modDetail.forApp.replace("{{app}}", options.app);
      if (key === "store.terminalInstall") return enUS.store.terminalInstall;
      if (key === "store.skillInstall") return enUS.store.skillInstall;
      return options?.defaultValue ?? key;
    },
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

it.each(mods.filter((mod) => modDetail(mod) && !needsTerminal(mod)))(
  "links $id to its host and exact Desktop entry",
  (mod) => {
    const { container } = render(
      <MemoryRouter>
        <StoreModDetail mod={mod} />
      </MemoryRouter>,
    );
    const heroes = container.querySelectorAll('article a img[loading="eager"]');
    // oracle-change: a clip that plays alone takes the place of the before and
    // after pair, and Merge shades shows its clip above the instructions.
    const shades = mod.id === "svgedit-merge-shades";
    const pictures = !modVideo(mod)?.alone && modDetail(mod)?.before ? 2 : 1;
    expect(heroes).toHaveLength(pictures);
    expect(
      screen.queryAllByText(/Choose Merge shades from the SVG-Edit menu/),
    ).toHaveLength(shades ? 1 : 0);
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
    // oracle-change: Desktop links live in the Get dialog, which store-setup.test.tsx checks for every mod.
    expect(container.querySelector('a[href^="agentnative-app:"]')).toBeNull();
    expect(
      screen
        .queryByRole("link", { name: "store.modDetail.get" })
        ?.getAttribute("href"),
    ).toBe(isReleasedMod(mod) ? "/download/#store=mod/" + mod.id : undefined);
    // oracle-change: Linked narration plays its clip in place of its two pictures.
    const alone = modVideo(mod)?.alone;
    expect(alone ? heroes[0]?.getAttribute("src") : undefined).toBe(
      alone?.poster,
    );
  },
);

// oracle-change: the command opens from a button instead of filling the header.
it.each(mods.filter((mod) => installCommand(mod) && needsTerminal(mod)))(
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
      const open = screen.getByRole("button", {
        name: "store.modInstallOptions",
      });
      expect(open.textContent).toBe("store.modInstallOptions");
      fireEvent.click(open);
      expect(
        screen.getByRole("dialog").querySelector("code")?.textContent,
      ).toBe("$ " + command);
      fireEvent.click(screen.getByRole("button", { name: "common.copyCode" }));
      await screen.findByText("common.copied");
      expect(writeText).toHaveBeenCalledWith(command);
      fireEvent.click(
        screen.getByRole("button", { name: "siteContent.copyPrompt" }),
      );
      expect(writeText).toHaveBeenLastCalledWith(
        `/an-mod ${mod.app} ${mod.id}`,
      );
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

function openTerminal(id: string) {
  const view = render(
    <SnackbarProvider>
      <MemoryRouter>
        <StoreModDetail mod={findMod(id)} />
      </MemoryRouter>
    </SnackbarProvider>,
  );
  const [open] = screen.getAllByRole("button", {
    name: "store.modInstallOptions",
  });
  assert(open);
  fireEvent.click(open);
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText("Install via terminal")).toBeTruthy();
  expect(within(dialog).getByText("Install via skill")).toBeTruthy();
  return { ...view, text: dialog.textContent };
}

it("says what a mod needs with its command and nothing when it has no such line", () => {
  const line =
    "Mac only. Needs Xcode Command Line Tools, Node.js 22.18 or newer, Git and 12 GB free. The first install takes about 5 minutes.";
  for (const [id, needs] of [
    ["vscode-canvas", line],
    ["vscode-code-move", line],
    ["vscode-pr-map", "Private pull requests don’t open from their address."],
    ["vscode-peel-stack", "Compare the branches on your Mac instead."],
    [
      "vscode-live-component",
      line + " Works with React projects that use Vite.",
    ],
    [
      "vscode-agent-workbench",
      "Chat needs your own agent, and most need you to sign in.",
    ],
  ] as const) {
    const { text, unmount } = openTerminal(id);
    expect(text).toContain(needs);
    unmount();
  }
  const { text, unmount } = openTerminal("excalidraw-tidy-diagram");
  expect(text).toContain("/an-mod excalidraw excalidraw-tidy-diagram");
  unmount();
});

it("keeps the command behind an icon beside Get where Desktop installs the mod", () => {
  const command = "npx an-mod@latest excalidraw excalidraw-tidy-diagram";
  render(
    <SnackbarProvider>
      <TerminalInstall command={command} beside />
    </SnackbarProvider>,
  );
  const button = screen.getByRole("button", { name: "Install via terminal" });
  expect(button.textContent).toBe("");
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(button);
  expect(screen.getByRole("dialog").textContent).toBe("$ " + command);
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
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
    // oracle-change: The credit names the archive. The titles are in the full credits.
    "Carol M. Highsmith Archive, Library of Congress",
  );
});

// oracle-change: Featured mods link the heading and offer Get. Each remaining row has one View.
it.each([
  ["figcraft", "FigCraft"],
  ["notecraft", "NoteCraft"],
])(
  "links every %s mod and offers Get on the featured examples",
  (appId, name) => {
    const { container } = render(
      <MemoryRouter>
        <ReviewMods appId={appId} name={name} />
      </MemoryRouter>,
    );
    const featured = container.querySelectorAll("article");
    expect(featured).toHaveLength(2);
    for (const example of featured) {
      expect(example.querySelector("h3 a")?.getAttribute("href")).toContain(
        "/apps/mods/" + example.id.slice(4) + "/",
      );
      expect(
        example
          .querySelector('a[aria-haspopup="dialog"]')
          ?.getAttribute("href"),
      ).toContain(example.id.slice(4));
    }
    const actions = [...container.querySelectorAll("[data-card-action]")];
    expect(actions.map((action) => action.textContent)).toEqual(
      modsForApp(appId)
        .filter(isReleasedMod)
        .slice(2)
        .map(() => "store.viewDetails"),
    );
    expect(container.querySelectorAll("a a, a button")).toHaveLength(0);
  },
);

it("shows NoteCraft's mods without an invitation to install", () => {
  render(
    <MemoryRouter>
      <ReviewMods appId="notecraft" name="NoteCraft" />
    </MemoryRouter>,
  );
  expect(screen.queryByRole("link", { name: "Make your own mod" })).toBeNull();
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

// oracle-change: The video and after image show a different port than requested.
it("keeps only the initial command for Tag your agent", () => {
  const { container } = render(
    <SnackbarProvider>
      <MemoryRouter>
        <StoreModDetail mod={findMod("ghostty-tag-agent")} />
      </MemoryRouter>
    </SnackbarProvider>,
  );
  expect(container.querySelector("article video")).toBeNull();
  expect(container.innerHTML).not.toContain("ghostty-tag-agent-after");
  expect(container.innerHTML).toContain("ghostty-tag-agent.webp");
  expect(modCardVideo(findMod("ghostty-tag-agent"))).toBeUndefined();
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
    if (detail.action) {
      expect(missingFiles([detail.action.screenshot])).toEqual([]);
      const action = screen.getByRole("button", { name: detail.action.alt });
      fireEvent.click(action);
      expect(action.getAttribute("aria-pressed")).toBe("true");
      expect(
        screen
          .getByRole("link", { name: detail.action.alt })
          .getAttribute("href"),
      ).toBe(detail.action.screenshot);
    }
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

it("shows the selected mod and hands its public ID to Desktop", () => {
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
  expect(screen.getByText("for FigCraft")).toBeTruthy();
  // oracle-change: Get carries the public ID, and its dialog holds the Desktop link.
  expect(
    screen
      .getByRole("link", { name: "store.modDetail.get" })
      .getAttribute("href"),
  ).toBe("/download/#store=mod/figcraft-classic-tools");
  expect(screen.getByText(/View → Panels/)).toBeTruthy();
  const shots = () =>
    screen.getAllByRole("img").map((img) => img.getAttribute("src"));
  // oracle-change: Classic UI now shows the finished result under its clip instead of a pair of screenshots.
  const result = modVideo(mod)?.alone;
  if (!result) throw new Error("Missing Classic UI recording");
  expect(shots()).toEqual([result.poster]);
});

it("keeps unillustrated listings and incomplete comparisons out of search", () => {
  expect(isModIndexable(findMod("appflowy-assistant"))).toBe(false);
  const illustrated = mods.filter((mod) => modDetail(mod));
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

// oracle-change: these mods have a page now, with the same header as every other mod.
it.each(publicMods.filter((mod) => !modDetail(mod)))(
  "shows $id with its introduction and its clip or uncropped picture",
  (mod) => {
    const { container } = render(
      <MemoryRouter>
        <StoreModDetail mod={mod} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      modName(mod.id),
    );
    // oracle-change: Short pages with benefits replace the one-line summary.
    const intro = modBenefits(mod.id, "en-US")?.intro ?? modSummary(mod.id);
    // oracle-change: One complete paragraph must survive inline emphasis without exposing its markers.
    expect(container.textContent).not.toContain("**");
    expect(
      [...container.querySelectorAll("p")].filter(
        (p) => p.textContent === stripHighlights(intro),
      ),
    ).toHaveLength(1);
    const image = modPoster(mod);
    const shown = [
      ...container.querySelectorAll('a[href^="/store-preview/"] img'),
    ].map((item) => item.getAttribute("src"));
    expect(shown).toEqual(image ? [image] : []);
    expect(container.querySelectorAll("video")).toHaveLength(
      modVideo(mod) ? 1 : 0,
    );
  },
);

const credited = mods.flatMap((mod) => {
  const picture = modDetail(mod)?.screenshot.split("?")[0] ?? "";
  const credit = pictureCredit(picture);
  return credit && !modVideo(mod)?.alone ? [{ id: mod.id, credit }] : [];
});

// oracle-change: Present frames shows its clip, with the recording credit, in place of the still.
it("covers the credit under a clip and under a still", () => {
  expect(credited.map(({ id }) => id)).toEqual(
    expect.arrayContaining(["vscode-canvas", "photocraft-keep-the-warp"]),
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
  for (const { text } of credit.credits)
    expect(container.textContent.split(text)).toHaveLength(2);
});

it.each([
  [
    "squoosh-batch-compression",
    // oracle-change: The rest is in the full credits.
    "Carol M. Highsmith Archive, Library of Congress",
  ],
  ["mail-split-pane", undefined],
])("credits the clip or picture of %s", (id, text) => {
  const { container } = render(
    <MemoryRouter>
      <StoreModDetail mod={findMod(id)} />
    </MemoryRouter>,
  );
  const credit = container.querySelector("bdi");
  expect(credit?.textContent).toBe(text);
});

it.each(["mail-split-pane"])(
  "outlines what %s adds and links to the clean picture",
  (id) => {
    const { container } = render(
      <MemoryRouter>
        <StoreModDetail mod={findMod(id)} />
      </MemoryRouter>,
    );
    const outline = container.querySelector("[data-mod-outline]");
    expect(outline?.closest("a")?.getAttribute("href")).toBe(
      modImage(findMod(id)),
    );
    expect(outline?.getAttribute("aria-hidden")).toBe("true");
  },
);

// oracle-change: Rows show the mod's icon, not a small picture.
it("shows a compact mod as its icon with its app's icon in the corner", () => {
  const { container } = render(
    <MemoryRouter>
      <ModRows list={[findMod("figcraft-stress-test-text")]} />
    </MemoryRouter>,
  );
  expect(container.querySelector("video")).toBeNull();
  expect(container.querySelectorAll("[data-host-badge] img")).toHaveLength(1);
});

// oracle-change: Focus peaking uses a credited photograph.
it("credits the photo under the lightcraft-focus-peaking clip", () => {
  render(
    <MemoryRouter>
      <StoreModDetail mod={findMod("lightcraft-focus-peaking")} />
    </MemoryRouter>,
  );
  const link = screen.getByRole("link", {
    name: "Carol M. Highsmith Archive, Library of Congress",
  });
  expect(link.getAttribute("href")).toBe(
    "https://www.loc.gov/item/2011630340/",
  );
});

const aloneMods = mods.filter((mod) => modVideo(mod)?.alone);
const withPage = aloneMods.filter((mod) => {
  const detail = modDetail(mod);
  return !!detail && "id" in detail;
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
    for (const { text } of credit?.credits ?? [])
      expect(container.textContent).toContain(text);
  },
);

it.each(aloneMods.filter(modCardVideo).map((mod) => mod.id))(
  "shows the %s clip's small still on its card",
  (id) => {
    const mod = findMod(id);
    const small = modCardPoster(mod) ?? "";
    expect(small).toContain("-800.webp?v=");
    expect(missingFiles([small])).toEqual([]);
    // oracle-change: Rows no longer show a picture.
    const { container: shelf } = render(
      <MemoryRouter>
        <ModPromoGrid list={[mod]} />
      </MemoryRouter>,
    );
    expect(
      shelf
        .querySelector("video")
        ?.parentElement?.parentElement?.querySelector("img")?.src,
    ).toContain(small);
    expect(shelf.querySelector(`img[src="${modImage(mod)}"]`)).toBeNull();
  },
);

it("links to both LightCraft mods on cards and rows", () => {
  const list = modsForApp("lightcraft");
  const { container } = render(
    <MemoryRouter>
      <ModPromoGrid list={list} />
      <ModRows list={list} />
    </MemoryRouter>,
  );
  for (const mod of list) {
    expect(
      container.querySelectorAll('a[href="/apps/mods/' + mod.id + '/"]').length,
    ).toBeGreaterThanOrEqual(2);
  }
  expect(container.textContent).not.toContain("store.getPaused");
});

it("says when a mod can't be installed and plays its clip only on its own page", () => {
  for (const id of withdrawnMods) {
    const mod = findMod(id);
    const { container } = render(
      <SnackbarProvider>
        <MemoryRouter>
          <StoreModDetail mod={mod} />
        </MemoryRouter>
      </SnackbarProvider>,
    );
    expect(container.textContent).toContain("store.modDetail.unavailable");
    expect(container.textContent).not.toContain("store.modDetail.selectMod");
    expect(container.textContent).not.toContain("store.modDetail.get");
    expect(container.querySelector('a[href*="#store=mod/"]')).toBeNull();
    expect(modCardVideo(mod)).toBeUndefined();
  }
});

// oracle-change: Desktop 0.2.2527 ships the keyboard flow for Explode layers.
it("offers Explode layers in Desktop and from the terminal", () => {
  const mod = findMod("figcraft-explode-layers");
  const { container } = render(
    <SnackbarProvider>
      <MemoryRouter>
        <StoreModDetail mod={mod} />
      </MemoryRouter>
    </SnackbarProvider>,
  );
  expect(container.textContent).not.toContain("store.modDetail.unavailable");
  expect(
    screen.getAllByRole("button", { name: "store.modInstallOptions" }).length,
  ).toBeGreaterThan(0);
  expect(
    screen
      .getByRole("link", { name: "store.modDetail.get" })
      .getAttribute("href"),
  ).toBe("/download/#store=mod/" + mod.id);
  expect(installCommand(mod)).toBe(
    "npx an-mod@latest figcraft figcraft-explode-layers",
  );
});

it.each([
  "pdfcraft-interleave-scans",
  "audacity-tame-sibilance",
  "squoosh-crop-freely",
  "pdfcraft-agent-mentions",
])("keeps %s available with a still and no playback", (id) => {
  const mod = findMod(id);
  const { container } = render(
    <SnackbarProvider>
      <MemoryRouter>
        <StoreModDetail mod={mod} />
      </MemoryRouter>
    </SnackbarProvider>,
  );
  expect(modVideo(mod)).toBeUndefined();
  expect(modCardVideo(mod)).toBeUndefined();
  expect(container.querySelector("article video")).toBeNull();
  expect(container.querySelector("article img")).toBeTruthy();
  expect(
    screen
      .getByRole("link", { name: "store.modDetail.get" })
      .getAttribute("href"),
  ).toBe("/download/#store=mod/" + id);
});

// oracle-change: The earlier clip did not use the released brush patch.
it("offers Smooth brush without the old recording", () => {
  const { container } = render(
    <SnackbarProvider>
      <MemoryRouter>
        <StoreModDetail mod={findMod("photocraft-smooth-brush")} />
      </MemoryRouter>
    </SnackbarProvider>,
  );
  expect(container.textContent).not.toContain("store.modDetail.unavailable");
  expect(modVideo(findMod("photocraft-smooth-brush"))).toBeUndefined();
  expect(
    screen
      .getByRole("link", { name: "store.modDetail.get" })
      .getAttribute("href"),
  ).toBe("/download/#store=mod/photocraft-smooth-brush");
});

// oracle-change: Verified replacement recordings now show the actual commands.
it.each([
  "ghostty-toggle-tabs",
  "cadcraft-group-circles",
  "cadcraft-total-paths",
])("shows the new %s recording at its natural size with its Get link", (id) => {
  const mod = findMod(id);
  const clip = modVideo(mod);
  expect(clip).toMatchObject({
    width: 1280,
    height: 800,
    src: expect.stringContaining("/mods/" + id + ".mp4?v="),
    alone: {
      poster: expect.stringContaining("/mods/" + id + "-result.webp?v="),
    },
  });
  expect(modCardVideo(mod)).toEqual(clip);
  const { container } = render(
    <SnackbarProvider>
      <MemoryRouter>
        <StoreModDetail mod={mod} />
      </MemoryRouter>
    </SnackbarProvider>,
  );
  expect(container.querySelectorAll("article video")).toHaveLength(1);
  expect(
    screen
      .getByRole("link", { name: "store.modDetail.get" })
      .getAttribute("href"),
  ).toBe("/download/#store=mod/" + id);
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
      <ModsBrowser term={term} appId="all" />
    </MemoryRouter>,
  );
  const rows = document.querySelector<HTMLElement>('[data-mods="rows"]');
  assert(rows, "expected mod search results");
  const first = within(rows).getAllByRole("link").at(0);
  assert(first, "expected the first mod row link");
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
      "Search Index\tCore\t95 ms\tCanary",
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
