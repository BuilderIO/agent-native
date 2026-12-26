import type { LoaderFunctionArgs } from "react-router";

import { reviewFor } from "../components/store-site/guides";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import {
  loader as englishLoader,
  loadLocalizedReview,
} from "./apps.reviews.$slug";
import { redirectLocalizedSiteContent } from "./localized-site-content-redirect";

export { default, meta } from "./apps.reviews.$slug";

// A review is served in a language only when its Stage 2 translation bundle is
// 100% complete and hash-matched. Until then its localized address temporarily
// redirects (302, never 301) to the English review.
export async function loader(args: LoaderFunctionArgs) {
  const { params, request } = args;
  const review = reviewFor(params.slug);
  if (!review || !storeRequestEnabled(request)) return englishLoader(args);
  const localized = await loadLocalizedReview(params.locale, params.slug);
  if (localized) return localized;
  return redirectLocalizedSiteContent(request, params.locale, review.path, 302);
}
