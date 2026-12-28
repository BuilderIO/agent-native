import { withSsrHtmlContentType } from "@agent-native/core/shared";
import {
  data,
  redirect,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";

import { benchmarkRedirects } from "../../lib/benchmark-redirects";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";

export function loader({
  params,
  request,
}: Pick<LoaderFunctionArgs, "params" | "request">) {
  const target = benchmarkRedirects.get("/oss-benchmarks/" + params.app);
  if (!target || !storeRequestEnabled(request))
    return data(null, { status: 404 });
  const url = new URL(target, request.url);
  return withSsrHtmlContentType(
    redirect(url.pathname + new URL(request.url).search + url.hash, 301),
    { varyByQuery: true },
  );
}

export const meta: MetaFunction = () => [
  { name: "robots", content: "noindex" },
];

export default function MissingBenchmark() {
  return <h1>404</h1>;
}
