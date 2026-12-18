import enUS from "../../i18n/en-US";
import {
  SITE_URL,
  agentNativeSocialImageUrl,
  withDefaultSocialImage,
} from "../../seo";
import { modName, modSummary } from "./store-mods-copy";
import { mods } from "./store-mods-data";
import { modsHub } from "./store-pages";

const { title, tagline, apps } = enUS.store;
export function pageMeta(
  title: string,
  imageTitle = title,
  description: string = tagline,
) {
  return withDefaultSocialImage(
    [
      { title },
      { name: "description", content: description },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
    ],
    agentNativeSocialImageUrl(imageTitle),
  );
}
export const STORE_META = {
  home: pageMeta("Agent-Native — " + title, title),
  apps: pageMeta(apps + " — Agent-Native"),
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

export function storeHubMeta(search: string, isMods: boolean, locale?: string) {
  const params = new URLSearchParams(search);
  const tags = isMods
    ? pageMeta(modsHub.title, enUS.guides.mods, modsHub.description)
    : storeAppsMeta(search);
  if (["q", "app", "category", "mod"].some((key) => params.has(key))) {
    return [...tags, { name: "robots", content: "noindex" }];
  }
  return isMods && !locale ? [...tags, markdownAlternate(modsHub.path)] : tags;
}
