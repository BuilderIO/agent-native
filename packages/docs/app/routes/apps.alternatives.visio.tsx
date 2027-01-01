import {
  data,
  useLoaderData,
  type MetaFunction,
  type LoaderFunctionArgs,
} from "react-router";

import { docsLocaleFromSegment } from "../components/docs-locale";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { TaskGuide } from "../components/store-site/task-guide";
import { visioGuide } from "../components/store-site/task-pages";
import VisioGuide from "../components/store-site/visio-guide";
import { socialCard } from "../lib/social-card.server";
import { taskDirectory } from "../lib/task-pages.server";
import { storeSocialImageMeta } from "../seo";
export function loader(args: LoaderFunctionArgs) {
  if (
    !storeRequestEnabled(args.request) ||
    (args.params.locale && !docsLocaleFromSegment(args.params.locale))
  )
    return data(null, { status: 404 });
  const page = taskDirectory(args.params.locale).guides.find((g) =>
    g.path.endsWith(visioGuide.path),
  );
  if (!page) return data(null, { status: 404 });
  return { page, card: socialCard(page.path) };
}
export const meta: MetaFunction<typeof loader> = ({ loaderData }) =>
  loaderData
    ? [
        ...storeSocialImageMeta(loaderData.card, loaderData.page.title),
        { title: loaderData.page.title + " | Agent-Native" },
        { name: "description", content: loaderData.page.description },
      ]
    : [];
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <VisioGuide />
    </TaskGuide>
  );
}
