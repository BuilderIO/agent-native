import {
  data,
  useLoaderData,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";

import { AppDetail } from "../components/store-site/store-apps";
import { apps } from "../components/store-site/store-content";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import enUS from "../i18n/en-US";

function loadApp({
  params,
  request,
}: Pick<LoaderFunctionArgs, "params" | "request">) {
  const app = apps.find((a) => a.id === params.slug);
  if (!app || !storeRequestEnabled(request)) return data(null, { status: 404 });
  return { app };
}
export const loader = loadApp;
export const clientLoader = loadApp;
export const meta: MetaFunction<typeof loader> = ({ loaderData: data }) =>
  data
    ? [
        {
          title: data.app.name.startsWith("Agent-Native ")
            ? data.app.name
            : data.app.name + " · Agent-Native",
        },
        {
          name: "description",
          content:
            enUS.store.summaries[
              data.app.id as keyof typeof enUS.store.summaries
            ],
        },
      ]
    : [];
export default function Detail() {
  const result = useLoaderData<typeof loader>();
  if (!result) return <h1>404</h1>;
  const { app } = result;
  return <AppDetail app={app} />;
}
