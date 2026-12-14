import type { MetaFunction } from "react-router";

import { StoreHome } from "../components/store-site/store-home";
import { STORE_META } from "../components/store-site/store-meta";
import { useStoreSite } from "../components/store-site/store-site-flag";
import { FrameworkHome } from "../components/website-redesign/framework-home";

export const meta: MetaFunction = () => STORE_META.home;

export default function Home() {
  if (useStoreSite()) return <StoreHome />;
  return <FrameworkHome />;
}
