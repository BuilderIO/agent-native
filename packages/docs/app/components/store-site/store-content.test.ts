import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { appPictures } from "./store-app-pictures";
import {
  apps,
  appsInGroup,
  appGroups,
  appScreenshots,
  featuredApps,
  firstPartyNames,
  storeApps,
  eligibleApp,
  isListed,
  isReleased,
  homeRows,
  groupForApp,
  mixApps,
  relatedApps,
} from "./store-content";
import { readStoreDestination, storeDestination } from "./store-destination";
import { hostApp, installCommand, needsTerminal } from "./store-mod-hosts";
import {
  featuredMods,
  illustratedMods,
  isReleasedMod,
  mods,
  offersMods,
  modIcon,
  modImage,
  modPicture,
  pictureRevisions,
} from "./store-mods-data";

describe("Store categories", () => {
  // oracle-change: Only the four curated Desktop picks rotate in Featured.
  it("matches the Desktop Store shelves and featured apps", () => {
    // oracle-change: Desktop now puts audio and video third and T3 Code first in developer tools.
    expect(appGroups.map((group) => group.id)).toEqual([
      "creative",
      "develop",
      "media",
      "documents",
      "data",
      "utilities",
      "communication",
      "productivity",
    ]);
    // oracle-change: the homepage and Discover prerender four pairs of Tier 1 featured apps.
    expect(featuredApps.map((app) => app.id)).toEqual([
      "photocraft",
      "ghostty",
      "t3",
      "code-server",
      "figcraft",
      "zen",
      "filmcraft",
      "excalidraw",
    ]);
    expect(
      appsInGroup("develop")
        .slice(0, 3)
        .map((app) => app.id),
    ).toEqual(["t3", "code-server", "chrome-devtools"]);
  });
  it("keeps audio tools in order when separating the Craft editors", () => {
    expect(mixApps(appsInGroup("media")).map((app) => app.id)).toEqual([
      "opendaw",
      "musescore",
      "hex",
      "handy",
      "meetily",
      "openwhispr",
      "helio",
      "audacity",
      "filmcraft",
      "hyperframes",
      "soundcraft",
      "pireel",
      "effectcraft",
    ]);
  });
  // oracle-change(packages/docs/app/components/store-site/store-content.test.ts): the homepage curates third-party apps across multiple rail pages instead of including first-party apps to cover every category.
  it("offers multiple pages of distinct apps and artwork on the homepage", () => {
    const shown = [...featuredApps, ...homeRows];
    const ids = homeRows.map((app) => app.id);
    expect(ids.length).toBeGreaterThan(9);
    expect(ids).toEqual(
      expect.arrayContaining([
        "vectorcraft",
        "pdfcraft",
        "zed",
        "opencode",
        "comfyui",
        "immich",
      ]),
    );
    for (const app of shown) {
      expect(app.id in firstPartyNames).toBe(false);
      expect(["super-productivity", "storybook"]).not.toContain(app.id);
      expect(storeApps).toContain(app);
    }
    expect(new Set(shown.map((app) => app.id)).size).toBe(shown.length);
    for (const app of shown)
      expect(appScreenshots(app).length).toBeGreaterThan(0);
  });
  // oracle-change: MailCraft has only branded siblings.
  it("recommends three categories, starting with a sibling when eligible", () => {
    for (const app of apps) {
      const picks = relatedApps(app);
      expect(picks.map((pick) => pick.id)).not.toContain(app.id);
      expect(new Set(picks.map(groupForApp)).size).toBe(3);
      const siblingIndex = app.id === "mailcraft" ? -1 : 0;
      expect(picks.map(groupForApp).indexOf(groupForApp(app))).toBe(
        siblingIndex,
      );
    }
  });

  it("keeps illustrated Craft apps eligible and compact-only listings out of recommendations", () => {
    const creative = appsInGroup("creative").filter((app) =>
      app.id.endsWith("craft"),
    );
    expect(creative.length).toBeGreaterThanOrEqual(9);
    expect(creative.every(eligibleApp)).toBe(true);
    for (const id of [
      "helio",
      "syncthing",
      "musescore",
      ...Object.keys(firstPartyNames),
      "storybook",
      "jspaint",
    ]) {
      expect(storeApps.some((app) => app.id === id)).toBe(true);
      expect(storeApps.filter(eligibleApp).some((app) => app.id === id)).toBe(
        false,
      );
      expect(storeApps.flatMap(relatedApps).some((app) => app.id === id)).toBe(
        false,
      );
    }
  });
  // oracle-change: Desktop hides retired apps from discovery while their public detail links remain valid.
  it("lists every group once and preserves retired detail links outside browsing", () => {
    const expected = appGroups.flatMap((group) => [...group.ids]);
    for (const id of [
      "anicraft",
      "fontcraft",
      "loopcraft",
      "sculta",
      "stencilcraft",
      "marimo",
      "readest",
      "opencut",
      "mailspring",
      "pixelorama",
      "markmap",
      "worldmonitor",
    ]) {
      expect(apps.some((app) => app.id === id)).toBe(true);
      expect(storeApps.some((app) => app.id === id)).toBe(false);
    }
    expect(new Set(expected).size).toEqual(expected.length);
    expect(storeApps.map((app) => app.id)).toEqual(expected);
  });
});

it.each(["zen", "openclaw", "calendar", "plannotator"])(
  "refreshes the cached %s preview when its image changes",
  (id) => {
    const app = storeApps.find((entry) => entry.id === id);
    if (!app) throw new Error(`Missing ${id} listing`);
    const file = new URL(
      `../../../public/store-preview/apps/${id}.webp`,
      import.meta.url,
    );
    const revision = createHash("sha256")
      .update(readFileSync(file))
      .digest("hex")
      .slice(0, 12);
    expect(appScreenshots(app).at(0)?.src).toBe(
      `/store-preview/apps/${id}.webp?v=${revision}`,
    );
  },
);

it.each(["calendar", "plannotator"])("shows one picture for %s", (id) => {
  const app = storeApps.find((entry) => entry.id === id);
  if (!app) throw new Error(`Missing ${id} listing`);
  expect(appScreenshots(app)).toHaveLength(1);
});

it.each([
  ["audacity", "main-audacity"],
  ["compositor", "riviera-compositor"],
  ["deckcraft", "edit-deckcraft"],
  ["ghostty", "ghostty-splits"],
  ["notecraft", "page-notecraft"],
  ["zed", "d-zed-main"],
])("lists %s with the guide pictures its page describes", (id, first) => {
  const app = storeApps.find((entry) => entry.id === id);
  if (!app) throw new Error(`Missing ${id} listing`);
  const shots = appScreenshots(app);
  expect(shots.at(0)?.src).toContain(`/${first}.webp`);
  expect(
    appPictures(app).map(({ src, width, height }) => ({ src, width, height })),
  ).toEqual(shots);
  for (const { src } of shots) {
    const [path, version] = src.split("?v=");
    if (!version) continue;
    const file = new URL("../../../public" + path, import.meta.url);
    const revision = createHash("sha256")
      .update(readFileSync(file))
      .digest("hex")
      .slice(0, 12);
    expect(version).toBe(revision);
  }
});

it("keeps Meeting Briefs available with its icon and no screenshot", () => {
  const mod = mods.find((entry) => entry.id === "calendar-meeting-briefs");
  if (!mod) throw new Error("Missing Meeting Briefs listing");
  expect(modImage(mod)).toBeUndefined();
  expect(modIcon(mod)).toContain("calendar-meeting-briefs.svg");
});

it("ships every advertised screenshot and unique mod destination", () => {
  const images = storeApps.flatMap((app) =>
    appScreenshots(app)
      .map((shot) => shot.src)
      .concat("/store-preview/icons/" + app.icon),
  );
  // oracle-change: Desktop still promotes mods for existing Mailspring installations.
  const targets = new Set([...storeApps.map((app) => app.id), "mailspring"]);
  // oracle-change: a mod installed by command can change an app without a listing.
  const byCommand = mods.filter((mod) => installCommand(mod));
  const inDesktop = mods.filter((mod) => !installCommand(mod));
  expect(byCommand).not.toHaveLength(0);
  expect(inDesktop).not.toHaveLength(0);
  for (const mod of byCommand) expect(hostApp(mod.app)).toBeTruthy();
  for (const mod of inDesktop) expect(targets).toContain(mod.app);
  for (const mod of illustratedMods) expect(modImage(mod)).toBeTruthy();
  for (const mod of featuredMods)
    expect(mod.app in firstPartyNames).toBe(false);
  expect(new Set(mods.map((m) => m.id)).size).toBe(mods.length);
  for (const path of [
    ...images,
    ...mods.map(modIcon),
    ...mods.map(modImage).filter(Boolean),
  ]) {
    const asset = new URL("../../../public" + path, import.meta.url);
    asset.search = "";
    expect(existsSync(asset)).toBe(true);
  }
});

it("keeps download selections routable and rejects retired offers", () => {
  // oracle-change: Desktop can't install the mods that only come with a command.
  const retired = mods.filter(
    (entry) => entry.app === "mailspring" || needsTerminal(entry),
  );
  for (const mod of retired) {
    expect(storeDestination({ type: "mod", id: mod.id })).toBeUndefined();
    expect(readStoreDestination("#store=mod/" + mod.id)).toBeUndefined();
  }
  for (const mod of mods.filter((entry) => !isReleasedMod(entry))) {
    expect(storeDestination({ type: "mod", id: mod.id })).toBeUndefined();
    expect(readStoreDestination("#store=mod/" + mod.id)).toBeUndefined();
  }
  for (const mod of mods.filter(
    (entry) => !retired.includes(entry) && isReleasedMod(entry),
  )) {
    const target = storeDestination({ type: "mod", id: mod.id });
    if (!target) throw new Error(`Missing download destination for ${mod.id}`);
    expect(target.mod?.id).toBe(mod.id);
    expect(readStoreDestination(target.hash)?.desktop).toBe(target.desktop);
  }
  for (const id of [
    "codeedit-focused-defaults",
    "compositor-navigator",
    "lapce-modal-editing",
    "rustyfiles-adaptive-layout",
    "zen-arc-command-chrome",
  ]) {
    expect(readStoreDestination("#store=mod/" + id)).toBeUndefined();
  }
});

it("offers no way to get a held app or its mods", () => {
  const held = storeApps.filter((app) => !isReleased(app.id));
  // oracle-change: Saving works in openDAW and SVG-Edit again, so both can be installed.
  expect(held.map((app) => app.id).sort()).toEqual(["lightcraft"]);
  for (const app of held) {
    expect(storeDestination({ type: "app", id: app.id })).toBeUndefined();
    expect(readStoreDestination("#store=app/" + app.id)).toBeUndefined();
    expect(
      mods.filter((mod) => mod.app === app.id).filter(isReleasedMod),
    ).toEqual([]);
    // oracle-change: An app whose Get is only paused keeps its cards.
    expect(eligibleApp(app)).toBe(isListed(app.id));
  }
  for (const app of held.filter(({ id }) => !isListed(id)))
    expect(featuredMods.filter((mod) => mod.app === app.id)).toEqual([]);
  expect(isListed("lightcraft")).toBe(true);
  expect(storeDestination({ type: "app", id: "notecraft" })).toBeTruthy();
  expect(
    mods.filter((mod) => mod.app === "notecraft").map((mod) => mod.id),
  ).toEqual(["notecraft-show-backlinks", "notecraft-find-broken-links"]);
  for (const id of [
    "excalidraw-run-diagram",
    "notecraft-show-backlinks",
    "notecraft-find-broken-links",
  ]) {
    const mod = mods.find((m) => m.id === id);
    if (!mod) throw new Error(id);
    expect(isReleasedMod(mod)).toBe(true);
    expect(installCommand(mod)).toContain(id);
  }
  expect(offersMods("notecraft")).toBe(true);
  expect(offersMods("figcraft")).toBe(true);
});

it.each(Object.keys(pictureRevisions))(
  "refreshes the cached %s picture when its file changes",
  (name) => {
    const file = new URL(
      `../../../public/store-preview/mods/${name}.webp`,
      import.meta.url,
    );
    const revision = createHash("sha256")
      .update(readFileSync(file))
      .digest("hex")
      .slice(0, 10);
    expect(modPicture(name)).toBe(
      `/store-preview/mods/${name}.webp?v=${revision}`,
    );
  },
);
