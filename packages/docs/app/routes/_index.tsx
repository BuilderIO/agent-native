import type { MetaFunction } from "react-router";

import { StoreHome } from "../components/store-site/store-home";
import { STORE_META } from "../components/store-site/store-meta";
import {
  STORE_SITE_ENABLED,
  isPreview,
  useStoreSite,
} from "../components/store-site/store-site-flag";
import { FrameworkHome } from "../components/website-redesign/framework-home";

export const meta: MetaFunction = ({ matches, location }) =>
  STORE_SITE_ENABLED || isPreview(location.search)
    ? STORE_META.home
    : (matches[0]?.meta ?? []);

export default function Home() {
  if (useStoreSite()) return <StoreHome />;
  return <FrameworkHome />;
}
