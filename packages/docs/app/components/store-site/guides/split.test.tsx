// @vitest-environment jsdom
// A browser holds a summary of every guide and loads one page's own. Each page
// has to come out exactly as the server drew it from all of them.
import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import type { ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createRoutesStub } from "react-router";
import { assert, expect, it, vi } from "vitest";

import { docsI18nCatalog } from "../../../i18n";
import { SnackbarProvider } from "../../website-redesign/ds/snackbar";
import { guideCards, guideSummary } from "./summary";

type Entry = Record<string, unknown>;
type Route = {
  default: ComponentType;
  meta?: (args: never) => unknown;
  loader?: (args: never) => unknown;
};

const routes = {
  review: () => import("../../../routes/apps.reviews.$slug"),
  reviews: () => import("../../../routes/apps.reviews._index"),
  alternatives: () => import("../../../routes/apps.alternatives.$slug"),
  store: () => import("../../../routes/apps.store.$slug"),
  apps: () => import("../../../routes/apps._index"),
  mods: () => import("../../../routes/apps.mods._index"),
  mod: () => import("../../../routes/apps.mods.$slug"),
  home: () => import("../../../routes/_index"),
  benchmarks: () => import("../../../routes/oss-benchmarks._index"),
  report: () => import("../../../routes/apps.alternatives.report"),
  translatedReview: () => import("../../../routes/$locale.apps.reviews.$slug"),
  translatedAlternatives: () =>
    import("../../../routes/$locale.apps.alternatives.$slug"),
};

let Snackbar: typeof SnackbarProvider = SnackbarProvider;

async function draw(
  route: Route,
  path: string,
  loaderData: unknown,
  locale: "en-US" | "de-DE" | "ja-JP" = "en-US",
) {
  const Stub = createRoutesStub([
    { id: "page", path, Component: route.default },
  ]);
  return (
    renderToStaticMarkup(
      <AgentNativeI18nProvider initialLocale={locale} catalog={docsI18nCatalog}>
        <Snackbar>
          <Stub
            initialEntries={[path]}
            hydrationData={{ loaderData: { page: loaderData } }}
          />
        </Snackbar>
      </AgentNativeI18nProvider>,
    ) +
    JSON.stringify(
      route.meta?.({
        loaderData,
        data: loaderData,
        matches: [{ loaderData: {} }],
        params: {},
        location: { pathname: path, search: "", hash: "" },
      } as never),
    )
  );
}

it("draws every guide page the same from the summary and its own guides", async () => {
  vi.stubEnv("VITE_STORE_SITE", "true");
  const all = (await import("./groups")).groups;
  const pages: {
    kind: keyof typeof routes;
    path: string;
    data: unknown;
    locale: "de-DE" | "ja-JP" | undefined;
    html: string;
  }[] = [];
  const add = async (
    kind: keyof typeof routes,
    path: string,
    slug?: string,
    locale?: "de-DE" | "ja-JP",
  ) => {
    const route = (await routes[kind]()) as unknown as Route;
    const data = await route.loader?.({
      params: { slug, app: slug, locale: locale?.toLowerCase() },
      request: new Request("http://localhost" + path),
    } as never);
    if (data instanceof Response) return;
    // A review can cover an app the Store doesn't list.
    if (
      kind === "store" &&
      !(data && typeof data === "object" && "app" in data)
    )
      return;
    // The browser gets the data as JSON, so both renders read the same copy.
    pages.push({
      kind,
      path,
      data,
      locale,
      html: await draw(route, path, data, locale),
    });
  };
  for (const group of all) {
    for (const { id, path } of group.reviews) {
      await add("review", path, id);
      await add("store", "/apps/store/" + id + "/", id);
    }
    for (const { slug } of group.alternatives)
      await add("alternatives", "/apps/alternatives/" + slug + "/", slug);
  }
  await add("alternatives", "/apps/alternatives/");
  await add("reviews", "/apps/reviews/");
  await add("apps", "/apps/");
  await add("mods", "/apps/mods/");
  await add("home", "/");
  await add("benchmarks", "/oss-benchmarks/");
  await add("report", "/apps/alternatives/report/");
  const { publicMods } = await import("../store-mods-data");
  const { storeModPath } = await import("../store-pages");
  for (const mod of publicMods.slice(0, 40)) {
    const path = storeModPath(mod);
    await add("mod", path, path.split("/").filter(Boolean).at(-1));
  }
  for (const locale of ["de-DE", "ja-JP"] as const) {
    const at = "/" + locale.toLowerCase() + "/apps/";
    for (const group of all) {
      for (const { slug } of group.alternatives)
        await add(
          "translatedAlternatives",
          at + "alternatives/" + slug + "/",
          slug,
          locale,
        );
      for (const { id } of group.reviews.slice(0, 4))
        await add("translatedReview", at + "reviews/" + id + "/", id, locale);
    }
  }

  const full = new Map<string, Entry>();
  const lists = {
    alternatives: ["alternatives", "slug"],
    apps: ["reviews", "id"],
    comparisons: ["comparisons", "slug"],
    originals: ["originals", "slug"],
  } as const;
  for (const group of all)
    for (const [kind, [list, key]] of Object.entries(lists))
      for (const entry of group[list] as unknown as Entry[])
        full.set(kind + "/" + String(entry[key]), entry);
  const summary = guideSummary(all);
  const cards = guideCards(all);

  vi.resetModules();
  const bare = structuredClone(summary) as unknown as Record<string, Entry[]>;
  vi.doMock("./groups", () => ({ groups: [bare] }));
  const { guidesFor } = await import("./load");
  // The fresh module graph has its own context, so it needs its own provider.
  Snackbar = (await import("../../website-redesign/ds/snackbar"))
    .SnackbarProvider;
  const fresh = new Map<string, [Entry, Entry]>();
  for (const [kind, [list, key]] of Object.entries(lists))
    for (const entry of bare[list] ?? [])
      fresh.set(kind + "/" + String(entry[key]), [entry, { ...entry }]);

  const wrong: string[] = [];
  for (const { kind, path, data, html, locale } of pages) {
    for (const [entry, stub] of fresh.values()) {
      for (const key of Object.keys(entry)) delete entry[key];
      Object.assign(entry, stub);
    }
    const stubOf = (name: string) => {
      const found = fresh.get(name);
      assert(found, name);
      return found[0];
    };
    for (const name of guidesFor(path))
      Object.assign(stubOf(name), full.get(name));
    if (kind === "reviews")
      for (const card of cards) Object.assign(stubOf("apps/" + card.id), card);
    const route = (await routes[kind]()) as unknown as Route;
    let drawn: string;
    try {
      drawn = await draw(route, path, data, locale);
    } catch (error) {
      wrong.push(path + " threw " + String(error));
      continue;
    }
    if (drawn !== html) {
      let at = 0;
      while (drawn[at] === html[at]) at++;
      wrong.push(
        path +
          " full: " +
          html.slice(at - 60, at + 90) +
          " || own: " +
          drawn.slice(at - 60, at + 90),
      );
    }
  }
  expect(pages.length).toBeGreaterThan(150);
  expect(wrong.slice(0, 12), `${wrong.length} pages differ`).toEqual([]);
}, 600_000);
