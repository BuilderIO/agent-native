// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { data, useLoaderData } from "react-router";

import { hyperframesVsRemotion } from "../components/store-site/guides/versus/hyperframes-vs-remotion";
import {
  HyperFramesRemotionLicensingAndCode,
  HyperFramesRemotionMaintenance,
} from "../components/store-site/hyperframes-remotion-sections";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { StoreVersus } from "../components/store-site/store-versus";
import { hyperframesRemotionGuide } from "../components/store-site/task-pages";
import { versusReport } from "../lib/store-versus.server";

export const meta = () => [
  { title: hyperframesRemotionGuide.title + " | Agent-Native" },
  { name: "description", content: hyperframesRemotionGuide.description },
];

export const loader = ({ request }: { request: Request }) =>
  storeRequestEnabled(request)
    ? versusReport(hyperframesVsRemotion)
    : data(null, { status: 404 });

export default function Page() {
  const report = useLoaderData<typeof loader>();
  return report ? (
    <StoreVersus
      {...report}
      afterFeatures={<HyperFramesRemotionLicensingAndCode />}
      afterPerformance={<HyperFramesRemotionMaintenance />}
    />
  ) : (
    <h1>404</h1>
  );
}
