import type { LoaderFunctionArgs } from "react-router";

import { reviewFor } from "../components/store-site/guides";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { loader as englishLoader } from "./apps.reviews.$slug";
import { redirectLocalizedSiteContent } from "./localized-site-content-redirect";

export { default, meta } from "./apps.reviews.$slug";

// A review is served in a language only when its text is really translated
// there. Until then its localized address temporarily redirects (302, never
// 301) to the English review, so caches do not pin the English page to an
// address that gets a translated page later. An unknown review is the
// English route 404.
export function loader(args: LoaderFunctionArgs) {
  const { params, request } = args;
  const review = reviewFor(params.slug);
  if (!review || !storeRequestEnabled(request)) return englishLoader(args);
  return redirectLocalizedSiteContent(request, params.locale, review.path, 302);
}
