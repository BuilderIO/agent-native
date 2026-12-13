import {
  data,
  useLoaderData,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";

import { AppDetail } from "../components/store-site/store-apps";
import { apps } from "../components/store-site/store-content";
import { STORE_SITE_ENABLED } from "../components/store-site/store-site-flag";
import enUS from "../i18n/en-US";

export function loader({ params }: LoaderFunctionArgs) {
  const app = apps.find((a) => a.id === params.slug);
  if (!app || !STORE_SITE_ENABLED) return data(null, { status: 404 });
  return { app };
}
export const meta: MetaFunction<typeof loader> = ({ loaderData: data }) =>
  data
    ? [
        { title: data.app.name + " · Agent-Native" },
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
