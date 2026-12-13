import enUS from "../../i18n/en-US";
const { title, tagline, apps } = enUS.store;
function pageMeta(title: string) {
  return [{ title }, { name: "description", content: tagline }];
}
export const STORE_META = {
  home: pageMeta("Agent-Native — " + title),
  apps: pageMeta(apps + " — Agent-Native"),
};
