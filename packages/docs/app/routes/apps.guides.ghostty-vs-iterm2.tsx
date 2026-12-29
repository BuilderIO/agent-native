// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { data, useLoaderData } from "react-router";

import { ghosttyVsIterm2 } from "../components/store-site/guides/versus/ghostty-vs-iterm2";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { StoreVersus } from "../components/store-site/store-versus";
import { ghosttyIterm2Guide } from "../components/store-site/task-pages";
import { versusReport } from "../lib/store-versus.server";

export const meta = () => [
  { title: ghosttyIterm2Guide.title + " | Agent-Native" },
  { name: "description", content: ghosttyIterm2Guide.description },
];

export const loader = ({ request }: { request: Request }) =>
  storeRequestEnabled(request)
    ? versusReport(ghosttyVsIterm2)
    : data(null, { status: 404 });

export default function Page() {
  const report = useLoaderData<typeof loader>();
  return report ? <StoreVersus {...report} /> : <h1>404</h1>;
}
