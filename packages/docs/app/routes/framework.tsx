import {
  storePageLoader,
  STORE_SITE_ENABLED,
} from "../components/store-site/store-site-flag";
import { FrameworkHome } from "../components/website-redesign/framework-home";
import enUS from "../i18n/en-US";

export const loader = storePageLoader;
export const meta = () =>
  !STORE_SITE_ENABLED
    ? []
    : [
        { title: enUS.homepage.footer.framework + " · Agent-Native" },
        { name: "description", content: enUS.store.framework },
      ];
export default function Framework() {
  return STORE_SITE_ENABLED ? <FrameworkHome /> : <h1>404</h1>;
}
