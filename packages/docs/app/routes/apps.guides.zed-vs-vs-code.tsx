// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { data, useLoaderData } from "react-router";

import { zedVsVsCode } from "../components/store-site/guides/versus/zed-vs-vs-code";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { StoreVersus } from "../components/store-site/store-versus";
import { zedVsCodeGuide } from "../components/store-site/task-pages";
import { versusReport } from "../lib/store-versus.server";

export const meta = () => [
  { title: zedVsCodeGuide.title + " | Agent-Native" },
  { name: "description", content: zedVsCodeGuide.description },
];

export const loader = ({ request }: { request: Request }) =>
  storeRequestEnabled(request)
    ? versusReport(zedVsVsCode)
    : data(null, { status: 404 });

export default function Page() {
  const report = useLoaderData<typeof loader>();
  return report ? <StoreVersus {...report} /> : <h1>404</h1>;
}
