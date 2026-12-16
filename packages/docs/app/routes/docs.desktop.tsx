import { useLoaderData, type MetaFunction } from "react-router";

import DocsLayout from "../components/DocsLayout";
import { GUIDE_DOCS } from "../components/store-site/desktop-guide-copy";
import {
  DesktopGuide,
  guideToc,
} from "../components/store-site/desktop-guides";
import { storePageLoader } from "../components/store-site/store-site-flag";

export const loader = storePageLoader;
export const clientLoader = storePageLoader;
export const meta: MetaFunction<typeof loader> = ({ loaderData }) =>
  !loaderData
    ? []
    : [
        { title: GUIDE_DOCS.app.title + " · Agent-Native" },
        { name: "description", content: GUIDE_DOCS.app.description },
      ];
export default function Guide() {
  if (!useLoaderData<typeof loader>()) return <h1>404</h1>;
  return (
    <DocsLayout hideEditLink toc={guideToc("app")}>
      <DesktopGuide id="app" />
    </DocsLayout>
  );
}
