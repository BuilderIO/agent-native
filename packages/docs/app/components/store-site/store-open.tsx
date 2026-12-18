import { useT } from "@agent-native/core/client/i18n";

import { Button } from "../website-redesign/ds/button";
import { isLinuxOnly } from "./store-content";
import { mods } from "./store-mods-data";
import { useDesktopDownloadPath } from "./store-site-flag";

type Destination = { type: "app" | "mod"; id: string };

// Keep the Desktop protocol navigation-only. Reconstruct from the resolved
// catalog selection so unrelated website parameters never reach the OS.
function storeLink(target: Destination) {
  const root = "agentnative-app://store/";
  // These native editors have Store listings but no direct Desktop protocol slug.
  if (
    target.type === "app" &&
    [
      "compositor",
      "codeedit",
      "lapce",
      "rustyfiles",
      "musescore",
      "helio",
      "audacity",
    ].includes(target.id)
  ) {
    return root + "?tab=apps&q=" + encodeURIComponent(target.id);
  }
  return root + target.type + "/" + encodeURIComponent(target.id);
}

export function StoreActions(target: Destination) {
  const t = useT();
  const download = useDesktopDownloadPath();
  const mod =
    target.type === "mod"
      ? mods.find((item) => item.id === target.id)
      : undefined;
  const app = target.type === "app" ? target.id : mod?.app;
  const destination: Destination =
    mod && "openApp" in mod ? { type: "app", id: mod.app } : target;
  return (
    <div className="flex max-w-full flex-wrap items-center gap-x-5 gap-y-3">
      <Button
        variant="cta"
        href={download}
        className="max-w-full whitespace-normal! text-center"
      >
        {isLinuxOnly(app)
          ? t("downloadPage.platforms.linux.primary")
          : t("header.download")}
      </Button>
      <a
        href={storeLink(destination)}
        className="text-sm font-medium underline-offset-4 hover:underline"
      >
        {t("store.openInAgentNative")}
      </a>
    </div>
  );
}
