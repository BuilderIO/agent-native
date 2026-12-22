import { useLoaderData } from "react-router";

import {
  benchmarkMethodology,
  benchmarkMeta,
} from "../components/store-site/benchmark-pages";
import { StoreBenchmarkMethodology } from "../components/store-site/store-benchmark-methodology";
import { storePageLoader } from "../components/store-site/store-site-flag";

export const loader = storePageLoader;
export const meta = benchmarkMeta(benchmarkMethodology);

export default function MethodologyPage() {
  return useLoaderData<typeof loader>() ? <StoreBenchmarkMethodology /> : null;
}
