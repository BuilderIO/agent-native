import { useLoaderData } from "react-router";

import {
  photoshopStudy,
  benchmarkMeta,
} from "../components/store-site/benchmark-pages";
import { StorePhotoshopBenchmark } from "../components/store-site/store-photoshop-benchmark";
import { storePageLoader } from "../components/store-site/store-site-flag";

export const loader = storePageLoader;
export const meta = benchmarkMeta(photoshopStudy);

export default function PhotoshopStudyPage() {
  return useLoaderData<typeof loader>() ? <StorePhotoshopBenchmark /> : null;
}
