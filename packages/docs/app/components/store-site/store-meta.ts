import enUS from "../../i18n/en-US";
import { localeAlternates } from "../../lib/site-content-seo";
import {
  DEFAULT_SOCIAL_IMAGE,
  SITE_URL,
  storeSocialImageMeta,
  agentNativeSocialImageUrl,
  socialImageTitle,
  withDefaultSocialImage,
} from "../../seo";
import { DOCS_LOCALES, sitePathForLocale } from "../docs-locale";
import { isModIndexable } from "./store-mod-details";
import type { Mod } from "./store-mods-data";
import { modsHub, modsHubPage, storeModPage } from "./store-pages";

const { title, tagline, apps } = enUS.store;
export function pageMeta(
  title: string,
  imageTitle: string | null = title,
  description: string = tagline,
  card?: string,
) {
  return withDefaultSocialImage(
    [
      { title },
      { name: "description", content: description },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      ...storeSocialImageMeta(card, imageTitle ?? title),
    ],
    imageTitle === null
      ? DEFAULT_SOCIAL_IMAGE
      : agentNativeSocialImageUrl(imageTitle),
  );
}
export const STORE_META = {
  home: pageMeta("Agent-Native · " + title.replace(/\.$/, ""), null),
  apps: pageMeta(
    enUS.store.appsPageTitle + " · Agent-Native",
    apps,
    enUS.store.intro,
  ),
};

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
  card?: string,
) {
  const messages = catalog ?? enUS;
  const hub = modsHubPage(messages);
  const params = new URLSearchParams(search);
  const tags = isMods
    ? pageMeta(
        hub.title,
        socialImageTitle(messages.guides.mods, enUS.guides.mods),
        hub.description,
        card,
      )
    : locale || card
      ? pageMeta(
          messages.store.appsPageTitle + " · Agent-Native",
          socialImageTitle(messages.store.apps, apps),
          messages.store.intro,
          card,
        )
      : STORE_META.apps;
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
  card?: string,
) {
  const { path, title, description, detail, name, app } = storeModPage(
    mod,
    copy,
  );
  const url = SITE_URL + sitePathForLocale(path, locale);
  const tags = pageMeta(title, name, description, card);
  if (!enabled || !detail || !isModIndexable(mod)) {
    return [...tags, { name: "robots", content: "noindex" }];
  }
  const image = SITE_URL + detail.screenshot;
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
