import enUS from "../i18n/en-US";
import {
  useLoaderData,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";
import { AppDetail } from "../components/store-site/store-apps";
import { apps } from "../components/store-site/store-content";
import { STORE_SITE_ENABLED } from "../components/store-site/store-site-flag";

export function loader({ params }: LoaderFunctionArgs) {
  const app = apps.find((a) => a.id === params.slug);
  if (!app || !STORE_SITE_ENABLED)
    throw new Response("Not Found", { status: 404 });
  return { app };
}
export const meta: MetaFunction<typeof loader> = ({ loaderData: data }) =>
  data
    ? [
        { title: data.app.name + " · Agent Native" },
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
  const { app } = useLoaderData<typeof loader>();
  return <AppDetail app={app} />;
}
