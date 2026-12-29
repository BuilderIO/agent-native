import { data, useLoaderData, type LoaderFunctionArgs } from "react-router";

// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { t3CodeVsOpenCode } from "../components/store-site/guides/versus/t3-code-vs-opencode";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { StoreVersus } from "../components/store-site/store-versus";
import { t3OpenCodeGuide } from "../components/store-site/task-pages";
import { versusReport } from "../lib/store-versus.server";

export const meta = () => [
  { title: t3OpenCodeGuide.title + " | Agent-Native" },
  { name: "description", content: t3OpenCodeGuide.description },
];

export const loader = ({ request }: Pick<LoaderFunctionArgs, "request">) =>
  storeRequestEnabled(request)
    ? versusReport(t3CodeVsOpenCode)
    : data(null, { status: 404 });

export default function Page() {
  const report = useLoaderData<typeof loader>();
  return report ? <StoreVersus {...report} /> : <h1>404</h1>;
}
