import { data, useLoaderData, type LoaderFunctionArgs } from "react-router";

import {
  benchmarkForSegment,
  benchmarkMeta,
} from "../components/store-site/benchmark-pages";
import { StoreBenchmarkDetail } from "../components/store-site/store-benchmark-detail";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { benchmarkDetail } from "../lib/store-benchmark-detail.server";

export function loader({
  params,
  request,
}: Pick<LoaderFunctionArgs, "params" | "request">) {
  const pair = benchmarkForSegment(params.app);
  if (!pair || !storeRequestEnabled(request))
    return data(null, { status: 404 });
  return benchmarkDetail(pair.id) ?? data(null, { status: 404 });
}

export const meta = benchmarkMeta();

export default function BenchmarkPage() {
  const result = useLoaderData<typeof loader>();
  return result ? <StoreBenchmarkDetail detail={result} /> : null;
}
