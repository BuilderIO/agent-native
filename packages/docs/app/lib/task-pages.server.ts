import {
  DEFAULT_DOCS_LOCALE,
  docsLocaleFromSegment,
  sitePathForLocale,
  translatedTask,
  type DocsLocale,
} from "../components/docs-locale";
import {
  taskGroups,
  taskGuides,
  taskIndex,
} from "../components/store-site/task-pages";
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

/** The guides index sorts its list by job. Groups with no translated guide drop out. */
export function groupedTaskDirectory(segment?: string) {
  const { index, guides } = taskDirectory(segment);
  const locale = docsLocaleFromSegment(segment) ?? DEFAULT_DOCS_LOCALE;
  const labels = storeMessages[locale].store.howto.groups;
  const groups = taskGroups.flatMap(({ key, guides: members }) => {
    const paths = new Set(
      members.map(({ path }) => sitePathForLocale(path, locale)),
    );
    const listed = guides.filter(({ path }) => paths.has(path));
    return listed.length ? [{ key, title: labels[key], guides: listed }] : [];
  });
  return { index, groups };
}

export function taskDirectory(segment?: string) {
  const locale = docsLocaleFromSegment(segment);
  return locale && locale !== DEFAULT_DOCS_LOCALE
    ? localizedTasks(locale)
    : { index: taskIndex, guides: taskGuides };
}
