import { useLoaderData, type MetaFunction } from "react-router";

import { storePageLoader } from "../components/store-site/store-site-flag";
import { FrameworkHome } from "../components/website-redesign/framework-home";
import enUS from "../i18n/en-US";

export const loader = storePageLoader;
export const clientLoader = storePageLoader;
export const meta: MetaFunction<typeof loader> = ({ loaderData }) =>
  !loaderData
    ? []
    : [
        { title: enUS.homepage.footer.framework + " · Agent-Native" },
        { name: "description", content: enUS.store.framework },
      ];
export default function Framework() {
  return useLoaderData<typeof loader>() ? <FrameworkHome /> : <h1>404</h1>;
}
