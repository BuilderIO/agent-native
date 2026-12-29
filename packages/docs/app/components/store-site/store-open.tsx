import { useT } from "@agent-native/core/client/i18n";

import { buttonClassName } from "../website-redesign/ds/button";
import { DesktopLinkDialog, DesktopLinkForm } from "./desktop-link";
import { TerminalInstall } from "./store-command";
import {
  type App,
  firstPartyNames,
  isLinuxOnly,
  isReleased,
  publisherOnlyUrl,
  storeApps,
} from "./store-content";
import { storeDestination, type StoreTarget } from "./store-destination";
import { modDetail } from "./store-mod-details";
import { installCommand } from "./store-mod-hosts";
import { modTarget } from "./store-mod-ideas";
import { mods } from "./store-mods-data";
import {
  AppWithAgentNative,
  getLink,
  publisherUrl,
  StoreSetup,
} from "./store-setup";
import {
  useDesktopDownloadPath,
  useMobileDevice,
  useStorePath,
} from "./store-site-flag";

export const sourceLink =
  "inline-flex w-fit items-center gap-1 text-sm font-normal text-[var(--b-text-secondary)] no-underline! underline-offset-4 hover:text-[var(--b-text-primary)] hover:underline! focus-visible:underline!";

export function StoreActions({
  align,
  guide,
  agentNativeLabel,
  agentNativeDescription,
  hidePublisherLink,
  outline,
  link,
  ...target
}: StoreTarget & {
  agentNativeLabel?: string;
  agentNativeDescription?: string;
  guide?: boolean | "task";
  align?: "start" | "end";
  hidePublisherLink?: boolean;
  /** Every Get below the one that opens the page. */
  outline?: boolean;
  /** Get as a text link, for the end of an app’s section. */
  link?: boolean;
}) {
  const t = useT();
  const mobile = useMobileDevice();
  const destination = storeDestination(target);
  const download = useDesktopDownloadPath(destination);
  const path = useStorePath();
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
      skill={{
        prompt: `/an-mod ${listed.app} ${listed.id}`,
        href: path("/docs/skills#skills"),
      }}
      beside={!!destination}
      requires={
        requires &&
        t(`store.modGuides.${listed.id}.requires`, { defaultValue: requires })
      }
    />
  );
  if (!destination) {
    const href = target.type === "app" && publisherOnlyUrl(target.id);
    if (!href) return terminal || null;
    const app = storeApps.find((entry) => entry.id === target.id);
    return (
      <a
        href={href}
        className={
          link
            ? getLink
            : buttonClassName({
                variant: outline ? "secondary" : "cta",
                className: "max-w-full whitespace-normal! text-center",
              })
        }
      >
        {t("downloadPage.downloadApp", { app: app?.name })}
      </a>
    );
  }
  const { app, mod, search } = destination;
  const note = isLinuxOnly(app.id) && (
    <span className="text-sm text-[var(--b-text-secondary)]">
      {t("store.linuxOnly")}
    </span>
  );
  const row = "flex max-w-full flex-wrap items-center gap-x-5 gap-y-3";
  const end = align ? align === "end" : Boolean(mod);
  const edition = guide === "task" && !mod ? app.guideEdition : undefined;
  const setupApp: App = edition
    ? {
        id: app.id,
        icon: app.icon,
        source: app.source,
        category: app.category,
        ...edition,
        browserApp: true,
      }
    : app;
  const publisher =
    guide && !mod && !Object.hasOwn(firstPartyNames, app.id)
      ? publisherUrl(setupApp)
      : undefined;
  const get =
    mobile && !publisher && !agentNativeLabel ? (
      <DesktopLinkDialog
        key={destination.hash}
        hash={destination.hash}
        outline={outline}
        link={link}
        label={
          mod
            ? t("store.modDetail.get")
            : t("downloadPage.getApp", { app: app.name })
        }
      />
    ) : (
      <StoreSetup
        key={destination.hash}
        app={setupApp}
        mod={mod}
        publisher={publisher}
        agentNativeLabel={agentNativeLabel}
        mobileForm={
          mobile && <DesktopLinkForm hash={destination.hash} dialog />
        }
        hidePublisherLink={
          hidePublisherLink || !!publisher || !!agentNativeLabel
        }
        outline={outline}
        link={link}
        search={search}
        desktop={destination.desktop}
        download={download}
      />
    );
  if (agentNativeLabel && !mod)
    return (
      <div className="flex flex-wrap items-center gap-4 border-t border-[var(--b-border-subtle)] pt-5">
        <div className="flex min-w-0 flex-[1_1_18rem] items-center gap-4">
          <AppWithAgentNative app={app} />
          <div className="min-w-0 text-pretty">
            <strong className="block font-semibold leading-snug">
              {agentNativeLabel}
            </strong>
            {agentNativeDescription && (
              <span className="mt-1 block text-sm leading-snug text-[var(--b-text-secondary)]">
                {agentNativeDescription}
              </span>
            )}
          </div>
        </div>
        {get}
        {note}
      </div>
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

export function MakeModAction({ appId }: { appId?: string | undefined }) {
  const t = useT();
  const mobile = useMobileDevice();
  const path = useStorePath();
  const target = appId ? modTarget(appId) : undefined;
  const hash = target?.hash ?? "";
  if (appId && !isReleased(appId)) return null;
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
