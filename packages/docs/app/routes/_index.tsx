import type { MetaFunction } from "react-router";

import { FrameworkPage } from "../components/store-site/store-framework";
import { StoreHome } from "../components/store-site/store-home";
import { STORE_META } from "../components/store-site/store-meta";
import { useStoreSite } from "../components/store-site/store-site-flag";

export const meta: MetaFunction = () => STORE_META.home;

export default function Home() {
  if (useStoreSite()) return <StoreHome />;
  return <FrameworkPage />;
}
