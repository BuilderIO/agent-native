import enUS from "../../i18n/en-US";
import { agentNativeSocialImageUrl, withDefaultSocialImage } from "../../seo";
const { title, tagline, apps } = enUS.store;
function pageMeta(title: string, imageTitle = title) {
  return withDefaultSocialImage(
    [
      { title },
      { name: "description", content: tagline },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: tagline },
    ],
    agentNativeSocialImageUrl(imageTitle),
  );
}
export const STORE_META = {
  home: pageMeta("Agent-Native — " + title, title),
  apps: pageMeta(apps + " — Agent-Native"),
};
