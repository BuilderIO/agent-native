import enUS from "../../i18n/en-US";
import {
  DEFAULT_SOCIAL_IMAGE,
  storeSocialImageMeta,
  agentNativeSocialImageUrl,
  withDefaultSocialImage,
} from "../../seo";
import { stripHighlights } from "./store-highlights";

// The root document needs these tags without importing the Store or guide catalogs.
const { title, tagline, apps } = enUS.store;
export function pageMeta(
  title: string,
  imageTitle: string | null = title,
  description: string = tagline,
  card?: string,
) {
  const cleanTitle = stripHighlights(title);
  const cleanDescription = stripHighlights(description);
  const cleanImageTitle =
    imageTitle === null ? null : stripHighlights(imageTitle);
  return withDefaultSocialImage(
    [
      { title: cleanTitle },
      { name: "description", content: cleanDescription },
      { name: "twitter:title", content: cleanTitle },
      { name: "twitter:description", content: cleanDescription },
      ...storeSocialImageMeta(card, cleanImageTitle ?? cleanTitle),
    ],
    cleanImageTitle === null
      ? DEFAULT_SOCIAL_IMAGE
      : agentNativeSocialImageUrl(cleanImageTitle),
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
