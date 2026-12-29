// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { data, useLoaderData } from "react-router";

import { openCodeVsPi } from "../components/store-site/guides/versus/opencode-vs-pi";
import { OpenCodePiTokens } from "../components/store-site/opencode-pi-tokens";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { StoreVersus } from "../components/store-site/store-versus";
import { piGuide } from "../components/store-site/task-pages";
import { versusReport } from "../lib/store-versus.server";
export const meta = () => [
  { title: piGuide.title + " | Agent-Native" },
  { name: "description", content: piGuide.description },
];
export const loader = ({ request }: { request: Request }) =>
  storeRequestEnabled(request)
    ? versusReport(openCodeVsPi)
    : data(null, { status: 404 });
export default function Page() {
  const report = useLoaderData<typeof loader>();
  return report ? (
    <StoreVersus {...report} afterPerformance={<OpenCodePiTokens />} />
  ) : (
    <h1>404</h1>
  );
}
