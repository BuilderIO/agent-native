import { useT } from "@agent-native/core/client/i18n";

import { DesktopLinkDialog } from "./desktop-link";
import { TerminalInstall } from "./store-command";
import { isLinuxOnly, isReleased, pauseReason } from "./store-content";
import { storeDestination, type StoreTarget } from "./store-destination";
import { modDetail } from "./store-mod-details";
import { installCommand } from "./store-mod-hosts";
import { mods } from "./store-mods-data";
import { StoreSetup } from "./store-setup";
import {
  useDesktopDownloadPath,
  useMobileDevice,
  useStorePath,
} from "./store-site-flag";

export function StoreActions({
  align,
  hidePublisherLink,
  ...target
}: StoreTarget & { align?: "start" | "end"; hidePublisherLink?: boolean }) {
  const t = useT();
  const mobile = useMobileDevice();
  const destination = storeDestination(target);
  const download = useDesktopDownloadPath(destination);
  const listed =
    target.type === "mod"
      ? mods.find((entry) => entry.id === target.id)
      : undefined;
  const command = listed && installCommand(listed);
  const detail = command ? modDetail(listed) : undefined;
  const requires = detail && "id" in detail ? detail.requires : undefined;
  const terminal = command && (
    <TerminalInstall
      command={command}
      beside={!!destination}
      requires={
        requires &&
        t(`store.modGuides.${listed.id}.requires`, { defaultValue: requires })
      }
    />
  );
  const paused = pauseReason(listed?.app ?? target.id);
  if (!destination)
    return terminal ? (
      terminal
    ) : paused ? (
      <p className="m-0 max-w-[36ch] text-sm text-[var(--b-text-secondary)]">
        {t(paused)}
      </p>
    ) : null;
  const { app, mod, search } = destination;
  const note = isLinuxOnly(app.id) && (
    <span className="text-sm text-[var(--b-text-secondary)]">
      {t("store.linuxOnly")}
    </span>
  );
  const row = "flex max-w-full flex-wrap items-center gap-x-5 gap-y-3";
  const end = align ? align === "end" : Boolean(mod);
  const get = mobile ? (
    <DesktopLinkDialog
      key={destination.hash}
      hash={destination.hash}
      label={
        mod
          ? t("store.modDetail.get")
          : t("downloadPage.getApp", { app: app.name })
      }
    />
  ) : (
    <StoreSetup
      key={destination.hash}
      app={app}
      mod={mod}
      hidePublisherLink={hidePublisherLink}
      search={search}
      desktop={destination.desktop}
      download={download}
    />
  );
  // Get moves to the right edge at sm. Two copies keep Tab in the visual order,
  // which CSS order would not.
  return (
    <div className={row + (end ? " sm:justify-end" : "")}>
      <div className="flex max-w-full items-center gap-1">
        {end && terminal && <div className="max-sm:hidden">{terminal}</div>}
        {get}
        {terminal && (
          <div className={end ? "sm:hidden" : undefined}>{terminal}</div>
        )}
      </div>
      {note}
    </div>
  );
}

// Desktop's Make a mod accepts source-editable editors and T3 Code.
// Other catalog entries can install packaged mods but need the app picker.
const modEditors = new Set([
  "actual-budget",
  "opendaw",
  "figcraft",
  "photocraft",
  "pdfcraft",
  "deckcraft",
  "wordcraft",
  "designcraft",
  "cadcraft",
  "filmcraft",
  "soundcraft",
  "materialcraft",
  "effectcraft",
  "gridcraft",
  "notecraft",
  "mailcraft",
  "vectorcraft",
  "lightcraft",
  "solidcraft",
  "texturecraft",
  "excalidraw",
  "squoosh",
  "super-productivity",
  "hyperframes",
  "posthog",
  "opencode",
  "openpencil",
  "opendesign",
  "openslide",
  "presenton",
  "pireel",
  "jspaint",
  "univer",
  "t3",
]);

export function MakeModAction({ appId }: { appId: string }) {
  const t = useT();
  const mobile = useMobileDevice();
  const path = useStorePath();
  const target = modEditors.has(appId)
    ? storeDestination({ type: "app", id: appId })
    : undefined;
  const hash = target?.hash ?? "";
  if (!isReleased(appId)) return null;
  return (
    <div className="flex justify-start">
      {mobile ? (
        <DesktopLinkDialog
          key={appId}
          hash={hash}
          label={t("downloadPage.makeMod")}
          makeMod
        />
      ) : (
        <StoreSetup
          key={appId}
          makeMod
          app={target?.app}
          desktop={
            "agentnative-app://store/?tab=mods" +
            (target ? "&app=" + target.app.id : "")
          }
          download={path("/download") + hash}
        />
      )}
    </div>
  );
}
