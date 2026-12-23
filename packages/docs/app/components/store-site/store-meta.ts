import enUS from "../../i18n/en-US";
import { localeAlternates } from "../../lib/site-content-seo";
import {
  DEFAULT_SOCIAL_IMAGE,
  SITE_URL,
  agentNativeSocialImageUrl,
  socialImageTitle,
  withDefaultSocialImage,
} from "../../seo";
import { DOCS_LOCALES, sitePathForLocale } from "../docs-locale";
import { isModIndexable } from "./store-mod-details";
import { modName, modSummary } from "./store-mods-copy";
import { mods, type Mod } from "./store-mods-data";
import { modsHub, modsHubPage, storeModPage } from "./store-pages";

const { title, tagline, apps } = enUS.store;
export function pageMeta(
  title: string,
  imageTitle: string | null = title,
  description: string = tagline,
  screenshot?: { url: string; alt: string; width: number; height: number },
) {
  return withDefaultSocialImage(
    [
      { title },
      { name: "description", content: description },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      ...(screenshot
        ? [
            { property: "og:image", content: screenshot.url },
            { property: "og:image:secure_url", content: screenshot.url },
            { property: "og:image:alt", content: screenshot.alt },
            { property: "og:image:width", content: String(screenshot.width) },
            { property: "og:image:height", content: String(screenshot.height) },
            { name: "twitter:image", content: screenshot.url },
            { name: "twitter:image:alt", content: screenshot.alt },
          ]
        : []),
    ],
    imageTitle === null
      ? DEFAULT_SOCIAL_IMAGE
      : agentNativeSocialImageUrl(imageTitle),
  );
}
export const STORE_META = {
  home: pageMeta("Agent-Native · " + title.replace(/\.$/, ""), null),
  apps: pageMeta(apps + " · Agent-Native"),
};

export function storeAppsMeta(search: string) {
  const params = new URLSearchParams(search);
  if (params.get("tab") !== "mods") return STORE_META.apps;
  const mod = mods.find(({ id }) => id === params.get("mod"));
  if (!mod) return STORE_META.apps;
  const name = modName(mod.id);
  return pageMeta(name + " · Agent-Native", name, modSummary(mod.id));
}

export function markdownAlternate(path: string) {
  return {
    tagName: "link",
    rel: "alternate",
    type: "text/markdown",
    href: SITE_URL + path.slice(0, -1) + ".md",
  };
}

export function storeHubMeta(
  search: string,
  isMods: boolean,
  locale?: string,
  catalog?: Pick<typeof enUS, "guides" | "store"> | null,
) {
  const messages = catalog ?? enUS;
  const hub = modsHubPage(messages);
  const params = new URLSearchParams(search);
  const tags = isMods
    ? pageMeta(
        hub.title,
        socialImageTitle(messages.guides.mods, enUS.guides.mods),
        hub.description,
      )
    : locale
      ? pageMeta(
          messages.store.apps + " · Agent-Native",
          socialImageTitle(messages.store.apps, apps),
          messages.store.intro,
        )
      : storeAppsMeta(search);
  if (
    locale ||
    ["q", "app", "category", "mod", "tab"].some((key) => params.has(key))
  ) {
    return [...tags, { name: "robots", content: "noindex" }];
  }
  return [...tags, markdownAlternate(isMods ? modsHub.path : "/apps/")];
}

export function storeBreadcrumbs(items: [string, string][]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map(([name, item], index) => ({
      "@type": "ListItem",
      position: index + 1,
      name,
      item,
    })),
  };
}

export function storeModMeta(
  mod: Mod,
  locale: string | undefined,
  enabled: boolean,
  copy = enUS.store,
) {
  const { path, title, description, detail, name, app } = storeModPage(
    mod,
    copy,
  );
  const url = SITE_URL + sitePathForLocale(path, locale);
  const image = SITE_URL + detail.screenshot;
  const tags = pageMeta(title, name, description, {
    url: image,
    alt: "id" in detail ? detail.alt : copy.modImages[detail.key].after,
    width: detail.width,
    height: detail.height,
  });
  if (!enabled || !isModIndexable(mod)) {
    return [...tags, { name: "robots", content: "noindex" }];
  }
  return [
    ...tags,
    markdownAlternate(sitePathForLocale(path, locale)),
    ...localeAlternates(path, DOCS_LOCALES),
    {
      "script:ld+json": {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "SoftwareApplication",
            name,
            description,
            url,
            image,
            screenshot: image,
            softwareRequirements: app.name,
            featureList: "id" in detail ? detail.task : detail.workflow,
            mainEntityOfPage: url,
          },
          storeBreadcrumbs([
            [
              copy.seeAllMods,
              SITE_URL + sitePathForLocale(modsHub.path, locale),
            ],
            [name, url],
          ]),
        ],
      },
    },
  ];
}
