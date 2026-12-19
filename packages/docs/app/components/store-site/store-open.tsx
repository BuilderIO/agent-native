import { useT } from "@agent-native/core/client/i18n";

import { Button } from "../website-redesign/ds/button";
import { DesktopLinkDialog } from "./desktop-link";
import { isLinuxOnly } from "./store-content";
import { storeDestination, type StoreTarget } from "./store-destination";
import { useDesktopDownloadPath, useMobileDevice } from "./store-site-flag";

export function StoreActions(target: StoreTarget) {
  const t = useT();
  const mobile = useMobileDevice();
  const destination = storeDestination(target);
  const download = useDesktopDownloadPath(destination);
  if (!destination) return null;
  const { app, mod, directMod, search } = destination;
  const primary = (
    <Button
      variant="cta"
      href={download}
      className="max-w-full whitespace-normal! text-center"
    >
      {isLinuxOnly(app.id)
        ? t("downloadPage.platforms.linux.primary")
        : t("store.modDetail.get")}
    </Button>
  );
  if (mobile)
    return <DesktopLinkDialog key={destination.hash} hash={destination.hash} />;
  return (
    <div className="flex max-w-full flex-wrap items-center gap-x-5 gap-y-3 sm:justify-end">
      <a
        href={destination.desktop}
        className="text-sm font-medium underline-offset-4 hover:underline!"
      >
        {search
          ? t("downloadPage.findApp", { app: app.name })
          : mod && !directMod
            ? t("store.open", { app: app.name })
            : t("store.openInAgentNative")}
      </a>
      {primary}
    </div>
  );
}
