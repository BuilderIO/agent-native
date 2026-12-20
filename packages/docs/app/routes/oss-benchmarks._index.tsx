import { useLoaderData } from "react-router";

import {
  benchmarkIndex,
  benchmarkMeta,
} from "../components/store-site/benchmark-pages";
import { StoreBenchmarks } from "../components/store-site/store-benchmarks";
import { storePageLoader } from "../components/store-site/store-site-flag";

export const loader = storePageLoader;
export const meta = benchmarkMeta(benchmarkIndex);

export default function BenchmarksPage() {
  return useLoaderData<typeof loader>() ? <StoreBenchmarks /> : null;
}
