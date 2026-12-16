import { StoreApps } from "../components/store-site/store-apps";
import { STORE_META } from "../components/store-site/store-meta";
import {
  STORE_SITE_ENABLED,
  isPreview,
  useStoreSite,
} from "../components/store-site/store-site-flag";
import TemplatesPage, {
  loader,
  meta as templatesMeta,
} from "./templates._index";

export { loader };

export const meta: import("react-router").MetaFunction = ({ location }) =>
  STORE_SITE_ENABLED || isPreview(location.search)
    ? STORE_META.apps
    : templatesMeta();

export default function AppsIndex() {
  return useStoreSite() ? <StoreApps /> : <TemplatesPage />;
}
