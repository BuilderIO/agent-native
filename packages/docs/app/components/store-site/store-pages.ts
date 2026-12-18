import enUS from "../../i18n/en-US";
import { sitePathForLocale } from "../docs-locale";
import { type App, storeApps } from "./store-content";

export function storeAppPage(app: App, copy = enUS.store) {
  const description = copy.summaries[app.id as keyof typeof copy.summaries];
  return {
    path: sitePathForLocale("/apps/store/" + app.id),
    title: app.name.startsWith("Agent-Native ")
      ? app.name
      : app.name + " · Agent-Native",
    description,
    listed: storeApps.some((entry) => entry.id === app.id),
  };
}

// The router loads the active Vite mode's environment before prerendering.
export function buildStorePages(storeFlag: string | undefined) {
  if (storeFlag === "false") return [];
  return storeApps.map((app) => {
    const { path, title, description } = storeAppPage(app);
    return {
      path,
      title,
      description,
      markdown: [
        `# ${app.name}`,
        "",
        description,
        "",
        ...(app.source ? [`- [${enUS.store.source}](${app.source})`] : []),
        `- [${enUS.store.download}](/download/)`,
        `- [${enUS.store.all}](/apps/)`,
        "",
      ].join("\n"),
    };
  });
}
