import { data, useLoaderData } from "react-router";

import {
  benchmarkIndex,
  benchmarkMeta,
} from "../components/store-site/benchmark-pages";
import { HeldBenchmarks } from "../components/store-site/store-benchmarks-held";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";

export function loader({ request }: { request: Request }) {
  return storeRequestEnabled(request)
    ? { held: true }
    : data(null, { status: 404 });
}
export const meta = benchmarkMeta(benchmarkIndex);

export default function BenchmarksPage() {
  return useLoaderData<typeof loader>() ? <HeldBenchmarks /> : null;
}
