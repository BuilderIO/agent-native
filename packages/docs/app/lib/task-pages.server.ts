import {
  DEFAULT_DOCS_LOCALE,
  docsLocaleFromSegment,
  sitePathForLocale,
  translatedTask,
  type DocsLocale,
} from "../components/docs-locale";
import { taskIndex, taskGuides } from "../components/store-site/task-pages";
import { storeMessages } from "./store-messages.server";

function localizedTasks(locale: DocsLocale) {
  const copy = storeMessages[locale].store.howto;
  const index = {
    path: sitePathForLocale(taskIndex.path, locale),
    title: copy.title,
    description: copy.description,
  };
  const guides = taskGuides.flatMap(({ path }) => {
    const key = translatedTask(path);
    if (!key || key === "index") return [];
    const { title, description } = copy[key];
    return [{ path: sitePathForLocale(path, locale), title, description }];
  });
  return { index, guides };
}

export function taskDirectory(segment?: string) {
  const locale = docsLocaleFromSegment(segment);
  return locale && locale !== DEFAULT_DOCS_LOCALE
    ? localizedTasks(locale)
    : { index: taskIndex, guides: taskGuides };
}
