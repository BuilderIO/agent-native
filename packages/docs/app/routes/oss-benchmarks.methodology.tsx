import { data, useLoaderData } from "react-router";

import {
  benchmarkMethodology,
  benchmarkMeta,
} from "../components/store-site/benchmark-pages";
import { StoreBenchmarkMethodology } from "../components/store-site/store-benchmark-methodology";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { socialCard } from "../lib/social-card.server";

export function loader({ request }: { request: Request }) {
  return storeRequestEnabled(request)
    ? { card: socialCard(benchmarkMethodology.path) }
    : data(null, { status: 404 });
}
export const meta = benchmarkMeta(benchmarkMethodology);

export default function MethodologyPage() {
  return useLoaderData<typeof loader>() ? <StoreBenchmarkMethodology /> : null;
}
