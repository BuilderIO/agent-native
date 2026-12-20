import { data, useLoaderData } from "react-router";

import {
  benchmarkIndex,
  benchmarkMeta,
} from "../components/store-site/benchmark-pages";
import { StoreBenchmarks } from "../components/store-site/store-benchmarks";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { benchmarkRows } from "../lib/store-report.server";

export function loader({ request }: { request: Request }) {
  return storeRequestEnabled(request)
    ? benchmarkRows()
    : data(null, { status: 404 });
}
export const meta = benchmarkMeta(benchmarkIndex);

export default function BenchmarksPage() {
  const rows = useLoaderData<typeof loader>();
  return rows ? <StoreBenchmarks rows={rows} /> : null;
}
