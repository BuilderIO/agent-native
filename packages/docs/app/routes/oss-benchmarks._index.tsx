import {
  data,
  type ShouldRevalidateFunctionArgs,
  useLoaderData,
} from "react-router";

import {
  benchmarkIndex,
  benchmarkMeta,
} from "../components/store-site/benchmark-pages";
import { StoreBenchmarks } from "../components/store-site/store-benchmarks";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { socialCard } from "../lib/social-card.server";
import { benchmarkRows } from "../lib/store-report.server";

export function loader({ request }: { request: Request }) {
  return storeRequestEnabled(request)
    ? { rows: benchmarkRows(), card: socialCard(benchmarkIndex.path) }
    : data(null, { status: 404 });
}
// The filters are in the address and need no new data.
export const shouldRevalidate = ({
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) =>
  currentUrl.pathname !== nextUrl.pathname && defaultShouldRevalidate;
export const meta = benchmarkMeta(benchmarkIndex);

export default function BenchmarksPage() {
  const result = useLoaderData<typeof loader>();
  return result ? <StoreBenchmarks rows={result.rows} /> : null;
}
