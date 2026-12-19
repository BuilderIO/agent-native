import { useT } from "@agent-native/core/client/i18n";

import { Button } from "../website-redesign/ds/button";
import { DesktopLinkDialog } from "./desktop-link";
import { storeDestination, type StoreTarget } from "./store-destination";
import { StoreSetup } from "./store-setup";
import { useDesktopDownloadPath, useMobileDevice } from "./store-site-flag";

export function StoreActions({
  align,
  ...target
}: StoreTarget & { align?: "start" | "end" }) {
  const t = useT();
  const mobile = useMobileDevice();
  const destination = storeDestination(target);
  const download = useDesktopDownloadPath(destination);
  if (!destination) return null;
  const { app, mod, directMod, search } = destination;
  if (mobile)
    return (
      <DesktopLinkDialog
        key={destination.hash}
        hash={destination.hash}
        label={
          mod
            ? t("store.modDetail.get")
            : t("downloadPage.getApp", { app: app.name })
        }
      />
    );
  const secondary = (
    <a
      href={destination.desktop}
      className="text-sm font-medium underline-offset-4 hover:underline!"
    >
      {search
        ? t("downloadPage.findApp", { app: app.name })
        : !mod
          ? t("downloadPage.alreadyInstalled")
          : !directMod
            ? t("store.open", { app: app.name })
            : t("store.openInAgentNative")}
    </a>
  );
  const primary = mod ? (
    <Button
      variant="cta"
      href={download}
      className="max-w-full whitespace-normal! text-center"
    >
      {t("store.modDetail.get")}
    </Button>
  ) : (
    <StoreSetup
      key={destination.hash}
      app={app}
      search={search}
      desktop={destination.desktop}
      download={download}
    />
  );
  const end = align ? align === "end" : Boolean(mod);
  return (
    <div
      className={
        "flex max-w-full flex-wrap items-center gap-x-5 gap-y-3" +
        (end ? " sm:justify-end" : "")
      }
    >
      {end ? secondary : primary}
      {end ? primary : secondary}
    </div>
  );
}
