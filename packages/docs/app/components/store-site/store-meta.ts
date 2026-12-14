import enUS from "../../i18n/en-US";
import { agentNativeSocialImageUrl, withDefaultSocialImage } from "../../seo";
const { title, tagline, apps } = enUS.store;
function pageMeta(title: string) {
  return withDefaultSocialImage(
    [{ title }, { name: "description", content: tagline }],
    agentNativeSocialImageUrl(title),
  );
}
export const STORE_META = {
  home: pageMeta("Agent-Native — " + title),
  apps: pageMeta(apps + " — Agent-Native"),
};
