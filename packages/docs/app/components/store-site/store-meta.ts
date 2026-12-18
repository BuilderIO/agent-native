import enUS from "../../i18n/en-US";
import { agentNativeSocialImageUrl, withDefaultSocialImage } from "../../seo";
import { modName, modSummary } from "./store-mods-copy";
import { mods } from "./store-mods-data";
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
