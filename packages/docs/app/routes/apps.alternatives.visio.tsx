import {
  data,
  useLoaderData,
  type MetaFunction,
  type LoaderFunctionArgs,
} from "react-router";

import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { TaskGuide } from "../components/store-site/task-guide";
import { visioGuide } from "../components/store-site/task-pages";
import VisioGuide from "../components/store-site/visio-guide";
import { socialCard } from "../lib/social-card.server";
import { storeSocialImageMeta } from "../seo";
export function loader(args: LoaderFunctionArgs) {
  if (!storeRequestEnabled(args.request)) return data(null, { status: 404 });
  return { card: socialCard(visioGuide.path) };
}
export const meta: MetaFunction<typeof loader> = ({ loaderData }) => [
  ...(loaderData
    ? storeSocialImageMeta(loaderData.card, visioGuide.title)
    : []),
  { title: visioGuide.title + " | Agent-Native" },
  { name: "description", content: visioGuide.description },
];
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <VisioGuide />
    </TaskGuide>
  );
}
