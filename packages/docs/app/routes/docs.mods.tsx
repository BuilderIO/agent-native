import { DesktopGuide } from "../components/store-site/desktop-guides";
import {
  storePageLoader,
  STORE_SITE_ENABLED,
} from "../components/store-site/store-site-flag";
import enUS from "../i18n/en-US";

export const loader = storePageLoader;
export const meta = () =>
  !STORE_SITE_ENABLED
    ? []
    : [
        { title: enUS.guides.modTitle + " · Agent-Native" },
        { name: "description", content: enUS.guides.modIntro },
      ];
export default function Guide() {
  if (!STORE_SITE_ENABLED) return <h1>404</h1>;
  return <DesktopGuide mods />;
}
