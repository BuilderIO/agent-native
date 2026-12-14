import { useLoaderData, type MetaFunction } from "react-router";

import { DesktopGuide } from "../components/store-site/desktop-guides";
import { storePageLoader } from "../components/store-site/store-site-flag";
import enUS from "../i18n/en-US";

export const loader = storePageLoader;
export const clientLoader = storePageLoader;
export const meta: MetaFunction<typeof loader> = ({ loaderData }) =>
  !loaderData
    ? []
    : [
        { title: enUS.guides.modTitle + " · Agent-Native" },
        { name: "description", content: enUS.guides.modIntro },
      ];
export default function Guide() {
  if (!useLoaderData<typeof loader>()) return <h1>404</h1>;
  return <DesktopGuide mods />;
}
