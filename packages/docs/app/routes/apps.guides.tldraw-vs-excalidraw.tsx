// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { data, useLoaderData } from "react-router";

import { tldrawVsExcalidraw } from "../components/store-site/guides/versus/tldraw-vs-excalidraw";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { StoreVersus } from "../components/store-site/store-versus";
import { tldrawExcalidrawGuide } from "../components/store-site/task-pages";
import { versusReport } from "../lib/store-versus.server";

export const meta = () => [
  { title: tldrawExcalidrawGuide.title + " | Agent-Native" },
  { name: "description", content: tldrawExcalidrawGuide.description },
];

export const loader = ({ request }: { request: Request }) =>
  storeRequestEnabled(request)
    ? versusReport(tldrawVsExcalidraw)
    : data(null, { status: 404 });

export default function Page() {
  const report = useLoaderData<typeof loader>();
  return report ? (
    <StoreVersus {...report} excludeMods={["excalidraw-dark"]} />
  ) : (
    <h1>404</h1>
  );
}
