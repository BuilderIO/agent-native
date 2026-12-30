import { redirect } from "react-router";

import { benchmarkIndex } from "../components/store-site/benchmark-pages";

export function loader() {
  return redirect(benchmarkIndex.path, 301);
}
