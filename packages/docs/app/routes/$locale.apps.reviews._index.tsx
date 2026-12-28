import type { LoaderFunctionArgs } from "react-router";

import { reviewsDirectory } from "../components/store-site/reviews-directory";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { loader as englishLoader } from "./apps.reviews._index";
import { redirectLocalizedSiteContent } from "./localized-site-content-redirect";

export { clientLoader, default, meta } from "./apps.reviews._index";

// Reviews are English until one is translated. The localized directory
// address temporarily redirects (302, never 301) to the English directory,
// like a single review does to its English review.
export function loader(args: LoaderFunctionArgs) {
  if (!storeRequestEnabled(args.request)) return englishLoader(args);
  return redirectLocalizedSiteContent(
    args.request,
    args.params.locale,
    reviewsDirectory.path,
    302,
  );
}
