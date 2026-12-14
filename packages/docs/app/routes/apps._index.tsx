import { StoreApps } from "../components/store-site/store-apps";
import { STORE_META } from "../components/store-site/store-meta";
import { STORE_SITE_ENABLED } from "../components/store-site/store-site-flag";
import TemplatesPage, {
  loader,
  meta as templatesMeta,
} from "./templates._index";

export { loader };

export const meta = () =>
  STORE_SITE_ENABLED ? STORE_META.apps : templatesMeta();

export default function AppsIndex() {
  return STORE_SITE_ENABLED ? <StoreApps /> : <TemplatesPage />;
}
