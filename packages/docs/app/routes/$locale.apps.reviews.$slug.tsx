import type { LoaderFunctionArgs } from "react-router";

import { reviewFor } from "../components/store-site/guides";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { loadLocalizedReview } from "../lib/localized-review.server";
import { loader as englishLoader } from "./apps.reviews.$slug";
import { redirectLocalizedSiteContent } from "./localized-site-content-redirect";

export { clientLoader, default, meta } from "./apps.reviews.$slug";

export async function loader(args: LoaderFunctionArgs) {
  const { params, request } = args;
  const review = reviewFor(params.slug);
  if (!review || !storeRequestEnabled(request)) return englishLoader(args);
  if (params.locale === "en-us")
    return redirectLocalizedSiteContent(
      request,
      params.locale,
      review.path,
      302,
    );
  const localized = await loadLocalizedReview(params.locale, params.slug);
  if (localized) return localized;
  return redirectLocalizedSiteContent(request, params.locale, review.path, 302);
}
