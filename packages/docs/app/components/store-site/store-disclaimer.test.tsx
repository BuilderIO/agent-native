// @vitest-environment jsdom

import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, onTestFinished } from "vitest";

import { docsI18nCatalog } from "../../i18n";
import arSA from "../../i18n/ar-SA";
import deDE from "../../i18n/de-DE";
import enUS from "../../i18n/en-US";
import esES from "../../i18n/es-ES";
import frFR from "../../i18n/fr-FR";
import hiIN from "../../i18n/hi-IN";
import jaJP from "../../i18n/ja-JP";
import koKR from "../../i18n/ko-KR";
import ptBR from "../../i18n/pt-BR";
import zhCN from "../../i18n/zh-CN";
import zhTW from "../../i18n/zh-TW";
import AppsIndex, { loader as appsLoader } from "../../routes/apps._index";
import AlternativeDetail, {
  loader as alternativeLoader,
} from "../../routes/apps.alternatives.$slug";
import ModDetail, { loader as modLoader } from "../../routes/apps.mods.$slug";
import AppDetailRoute, {
  loader as appLoader,
} from "../../routes/apps.store.$slug";
import { alternatives } from "./store-alternatives-data";
import { storeApps } from "./store-content";
import { hasPublicModPage } from "./store-mod-details";
import { mods } from "./store-mods-data";

const notice =
  "All trademarks belong to their respective owners. Listings do not imply affiliation or endorsement.";

afterEach(cleanup);

async function renderRoute(path: string) {
  const router = createMemoryRouter(
    [
      {
        path: "/apps",
        loader: ({ request }) => appsLoader({ request } as never),
        element: <AppsIndex />,
      },
      {
        path: "/apps/store/:slug",
        loader: appLoader,
        element: <AppDetailRoute />,
      },
      { path: "/apps/mods/:slug", loader: modLoader, element: <ModDetail /> },
      {
        path: "/apps/alternatives/:slug",
        loader: alternativeLoader,
        element: <AlternativeDetail />,
      },
    ],
    { initialEntries: [path] },
  );
  await new Promise<void>((resolve) => {
    const stop = router.subscribe(({ initialized }) => {
      if (initialized) resolve();
    });
    if (router.state.initialized) resolve();
    onTestFinished(stop);
  });
  render(
    <AgentNativeI18nProvider catalog={docsI18nCatalog} initialLocale="en-US">
      <RouterProvider router={router} />
    </AgentNativeI18nProvider>,
  );
  return screen.getAllByText(notice);
}

it.each([
  "/apps/",
  "/apps/store/" + storeApps.find(Boolean)?.id + "/",
  "/apps/mods/" + mods.find(hasPublicModPage)?.id + "/",
  "/apps/alternatives/" + alternatives.find(Boolean)?.slug + "/",
])("shows the trademark notice once on %s", async (path) => {
  expect(await renderRoute(path)).toHaveLength(1);
});

it.each([
  ["ar-SA", arSA],
  ["de-DE", deDE],
  ["es-ES", esES],
  ["fr-FR", frFR],
  ["hi-IN", hiIN],
  ["ja-JP", jaJP],
  ["ko-KR", koKR],
  ["pt-BR", ptBR],
  ["zh-CN", zhCN],
  ["zh-TW", zhTW],
])("translates the trademark notice for %s", (_locale, messages) => {
  expect(enUS.store.trademarkNotice).toBe(notice);
  expect(messages.store.trademarkNotice).toBeTruthy();
  expect(messages.store.trademarkNotice).not.toBe(notice);
  expect(messages.store.trademarkNotice).not.toContain("\u2014");
});
