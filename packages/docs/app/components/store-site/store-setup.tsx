import { trackEvent } from "@agent-native/core/client/analytics";
import { useT } from "@agent-native/core/client/i18n";
import {
  IconArrowUpRight,
  IconDownload,
  IconPlus,
  IconX,
} from "@tabler/icons-react";
import { useRef, useState } from "react";

import {
  useDesktopRelease,
  withInstallerVersion,
  useMacInstaller,
  type DownloadOption,
} from "../desktop-download";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "../ui/dialog";
import { Button, buttonClassName } from "../website-redesign/ds/button";
import { type App, isLinuxOnly } from "./store-content";
import { useModCopy } from "./store-mods-copy";
import { modIcon, type Mod } from "./store-mods-data";
import { AppIcon } from "./store-tiles";

type SetupProps = (
  | { makeMod: true; app: App | undefined; mod?: never; search?: never }
  | { makeMod?: false; app: App; mod?: Mod | undefined; search: boolean }
) & {
  hidePublisherLink?: boolean | undefined;
  outline?: boolean | undefined;
  link?: boolean | undefined;
  desktop: string;
  download: string;
};
/** A Get that reads as a link. */
export const getLink =
  "inline-flex cursor-pointer items-center border-0 bg-transparent p-0 text-sm font-medium text-[var(--b-text-primary)] underline! underline-offset-4 max-sm:min-h-11";
const secondary =
  "text-sm text-[var(--b-text-secondary)] underline-offset-4 hover:underline";

function AgentNativeIcon() {
  return (
    <span className="grid size-[30px] shrink-0 place-items-center rounded-[9px] border border-[var(--c-neutral-700)] bg-[var(--c-neutral-950)] ring-2 ring-[var(--b-bg-page)]">
      <img
        src="/agent-native-icon-dark.svg"
        width={19}
        height={11}
        alt=""
        loading="lazy"
        decoding="async"
      />
    </span>
  );
}

const divider = "border-t border-[var(--b-border-title-row)]";
const link =
  "font-medium text-[var(--b-text-primary)] underline underline-offset-4";
const centered =
  divider +
  " mt-5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 pt-4 text-center text-sm text-[var(--b-text-secondary)]";
const cta = "w-full whitespace-normal! text-center";

const heading = "m-0 text-xl font-semibold leading-tight tracking-tight";
const explanation =
  "mt-1 text-base leading-snug text-[var(--b-text-secondary)]";
const numberStyle =
  "grid size-7 shrink-0 place-items-center rounded-full text-sm font-medium";

function focusDownloadTitle(title: HTMLHeadingElement | null) {
  title?.focus();
}

function ListingIcon({
  app,
  mod,
  size,
}: {
  app: App;
  mod: Mod | undefined;
  size: number;
}) {
  if (!mod) return <AppIcon app={app} size={size} />;
  return (
    <img
      src={modIcon(mod)}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className="shrink-0 rounded-[22%]"
    />
  );
}

function PublisherLink({ app }: { app: App }) {
  const t = useT();
  const website = app.url.startsWith("https://") ? app.url : undefined;
  const href = app.publisherDownload || website || app.source;
  if (!href) return null;
  return (
    <div className={centered}>
      {app.publisherDownload && <span>{t("downloadPage.standard")}</span>}
      <a className={link} href={href} target="_blank" rel="noreferrer">
        {app.publisherDownload
          ? t("downloadPage.downloadFrom", {
              host: new URL(href).hostname.replace(/^www\./, ""),
            })
          : website
            ? t("store.open", { app: app.name })
            : t("store.source")}
      </a>
    </div>
  );
}

function SetupSteps({
  makeMod,
  hidePublisherLink,
  app,
  mod,
  desktop,
  download,
  search,
  release,
  macKind,
}: SetupProps & {
  release: ReturnType<typeof useDesktopRelease>;
  macKind: ReturnType<typeof useMacInstaller>;
}) {
  const t = useT();
  const copy = useModCopy();
  const { channel, downloadOptions, manifest, manifestError, retry } = release;
  const [selected, setSelected] = useState<DownloadOption>();
  const ua = navigator.userAgent;
  const platform = /Windows NT/i.test(ua)
    ? "windows"
    : /Linux/i.test(ua)
      ? "linux"
      : /Macintosh|Mac OS X/i.test(ua)
        ? "mac"
        : null;
  const choices = downloadOptions.filter(
    (o) =>
      o.platform === platform &&
      (!isLinuxOnly(app?.id) || o.kind === "linux-appimage-x64"),
  );
  const primary = macKind
    ? choices.find((o) => o.kind === macKind)
    : choices[0];
  const alternatives = macKind ? [] : choices.filter((o) => o !== primary);
  const name = { app: app?.name ?? "" };
  const title = mod ? { app: copy.name(mod.id) } : name;
  // Desktop opens these mods from their app's listing, not one of their own.
  const selectMod =
    mod && "openApp" in mod
      ? t("store.modDetail.selectMod", { ...name, name: copy.name(mod.id) })
      : undefined;
  const openMod = search
    ? t("downloadPage.findApp", name)
    : selectMod
      ? t("store.open", name)
      : t("store.openInAgentNative");
  const [choosing, setChoosing] = useState(false);
  function started(option: DownloadOption) {
    setSelected(option);
    trackEvent("desktop_download", {
      channel,
      platform: option.platform,
      arch: option.kind,
      label: t(option.primaryLabelKey),
    });
  }
  const installer = !manifest ? (
    manifestError ? (
      <div role="alert">
        {t("downloadPage.loadError")}{" "}
        <button className="cursor-pointer underline" onClick={retry}>
          {t("downloadPage.retry")}
        </button>
      </div>
    ) : (
      <span role="status">{t("downloadPage.checkingRelease")}</span>
    )
  ) : !primary ? (
    <p>{t("downloadPage.unavailable")}</p>
  ) : (
    <>
      <Button
        variant="cta"
        icon={IconDownload}
        className={cta}
        href={primary.asset.url}
        target="_blank"
        rel="noreferrer"
        title={withInstallerVersion(t(primary.primaryLabelKey), primary)}
        onClick={() => started(primary)}
      >
        {makeMod || alternatives.length || primary.asset.version
          ? withInstallerVersion(t(primary.primaryLabelKey), primary)
          : t("downloadPage.getVia")}
      </Button>
      {alternatives.map((option) => (
        <a
          key={option.kind}
          className={secondary + " mt-3 block text-center underline"}
          href={option.asset.url}
          target="_blank"
          rel="noreferrer"
          onClick={() => started(option)}
        >
          {withInstallerVersion(t(option.primaryLabelKey), option)}
        </a>
      ))}
      {manifestError && (
        <p
          role="alert"
          className="mt-3 text-center text-sm text-[var(--b-text-secondary)]"
        >
          {t("downloadPage.cached", { version: manifest.version })}{" "}
          <button className="cursor-pointer underline" onClick={retry}>
            {t("downloadPage.retry")}
          </button>
        </p>
      )}
      {platform === "mac" && alternatives.length > 0 && (
        <p className="mt-3 text-sm text-[var(--b-text-secondary)]">
          {t("downloadPage.chooseMac")}
        </p>
      )}
    </>
  );
  const other = (
    <a
      href={download}
      className={secondary + " inline-flex items-center gap-1"}
    >
      {t("downloadPage.otherDownloads")}
      <IconArrowUpRight size={14} aria-hidden />
    </a>
  );
  const retryLink = selected && (
    <a
      href={selected.asset.url}
      target="_blank"
      rel="noreferrer"
      onClick={() => started(selected)}
      className={secondary + " underline"}
    >
      {t("downloadPage.downloadAgain")}
    </a>
  );
  if (!makeMod && !selected) {
    const multiple = alternatives.length > 0;
    return (
      <>
        <DialogTitle className="m-0 pe-7 text-[1.6875rem] font-semibold leading-tight tracking-tight">
          {t("downloadPage.getApp", title)}
        </DialogTitle>
        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-1 items-center gap-4">
            <div className="relative h-[60px] w-[67px] shrink-0">
              <ListingIcon app={app} mod={mod} size={56} />
              <div className="absolute right-0 bottom-0">
                <AgentNativeIcon />
              </div>
            </div>
            <div>
              {!mod && (
                <h3 className={heading}>{t("downloadPage.setupApp", name)}</h3>
              )}
              <DialogDescription className={mod ? "text-base" : explanation}>
                {mod
                  ? copy.summary(mod.id)
                  : t("downloadPage.setupIntro", name)}
              </DialogDescription>
            </div>
          </div>
          <div className="text-sm sm:max-w-[45%]">
            {multiple ? (
              <Button
                variant="cta"
                icon={IconDownload}
                className={cta}
                aria-expanded={choosing}
                onClick={() => setChoosing(!choosing)}
              >
                {t("downloadPage.getVia")}
              </Button>
            ) : (
              installer
            )}
          </div>
        </div>
        {multiple && choosing && (
          <div className="mt-5 text-center">{installer}</div>
        )}
        {!hidePublisherLink && !mod && <PublisherLink app={app} />}
        <div className={centered}>
          <span>{t("downloadPage.alreadyInstalled")}</span>
          <a
            className={link + " inline-flex items-center gap-1"}
            href={desktop}
          >
            {mod
              ? openMod
              : search
                ? t("downloadPage.findApp", name)
                : t("downloadPage.openListing", name)}
            <IconArrowUpRight size={16} aria-hidden />
          </a>
          {selectMod && <span className="w-full">{selectMod}</span>}
          {!primary && other}
        </div>
      </>
    );
  }
  if (makeMod) {
    const steps = [
      selected ? t(selected.installHelpKey) : t("downloadPage.openInstaller"),
      app ? t("downloadPage.pickModApp", name) : t("downloadPage.pickMod"),
      t("downloadPage.describeMod"),
    ];
    return (
      <>
        <div className="flex items-center gap-3 pe-7">
          {app && <AppIcon app={app} size={48} />}
          <DialogTitle className="m-0 text-2xl font-medium tracking-tight">
            {t("downloadPage.makeMod")}
          </DialogTitle>
        </div>
        <DialogDescription
          className={
            selected
              ? "mt-3 text-base leading-relaxed text-[var(--b-text-secondary)]"
              : "sr-only"
          }
        >
          {selected
            ? t("downloadPage.downloading")
            : t("downloadPage.describeMod")}
        </DialogDescription>
        <div
          aria-live="polite"
          className="mt-5 border-t border-[var(--b-border-subtle)] pt-5"
        >
          <ol className="m-0 mb-6 grid list-none gap-4 p-0">
            {steps.map((step, index) => (
              <li
                key={step}
                className="flex items-start gap-3 text-sm leading-relaxed"
              >
                <span
                  aria-hidden
                  className="grid size-6 shrink-0 place-items-center rounded-full border border-[var(--b-border-default)] font-medium"
                >
                  {index + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
          {selected ? (
            <Button className={cta} href={desktop} variant="cta">
              {t("downloadPage.openMods")}
            </Button>
          ) : (
            installer
          )}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--b-border-subtle)] pt-4">
          {retryLink || (
            <a className={secondary} href={desktop}>
              {t("downloadPage.openMods")}
            </a>
          )}
          {other}
        </div>
      </>
    );
  }
  if (!selected) return null;
  return (
    <>
      <div className="flex items-center gap-3 pe-7">
        <AgentNativeIcon />
        <DialogTitle
          tabIndex={-1}
          ref={focusDownloadTitle}
          className="m-0 text-lg font-semibold tracking-tight text-[var(--b-text-primary)] outline-none"
        >
          {t("downloadPage.downloading")}
        </DialogTitle>
      </div>
      <ol className="m-0 mt-5 grid list-none gap-4 p-0">
        <li className="flex items-start gap-3">
          <span
            aria-hidden
            className={
              numberStyle + " border border-[var(--b-border-title-row)]"
            }
          >
            1
          </span>
          <div>
            <h3 className={heading}>{t("downloadPage.openInstaller")}</h3>
            <p className={explanation}>
              {t(selected.installHelpKey)} {t("downloadPage.backHere")}
            </p>
          </div>
        </li>
        <li className={divider + " flex items-start gap-3 pt-5"}>
          <span
            aria-hidden
            className={
              numberStyle +
              " bg-[var(--b-text-primary)] text-[var(--b-bg-page)]"
            }
          >
            2
          </span>
          <div className="min-w-0 flex-1">
            <h3 className={heading}>{t("downloadPage.continueApp", title)}</h3>
            <DialogDescription className={explanation}>
              {mod
                ? (selectMod ?? copy.summary(mod.id))
                : t("downloadPage.returnHere", name)}
            </DialogDescription>
            <Button className={cta + " mt-4"} href={desktop} variant="cta">
              <ListingIcon app={app} mod={mod} size={26} />
              {mod
                ? openMod
                : search
                  ? t("downloadPage.findApp", name)
                  : t("downloadPage.openApp", name)}
            </Button>
          </div>
        </li>
      </ol>
      <div className="mt-4 flex flex-wrap justify-center gap-4">
        {retryLink}
        {other}
      </div>
    </>
  );
}

export function StoreSetup(props: SetupProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const macKind = useMacInstaller();
  const [warm, setWarm] = useState(false);
  const release = useDesktopRelease(warm || open);
  const trigger = useRef<HTMLAnchorElement>(null);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <a
        ref={trigger}
        onPointerEnter={() => setWarm(true)}
        onFocus={() => setWarm(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={
          props.link
            ? getLink
            : buttonClassName({
                variant: props.makeMod || props.outline ? "secondary" : "cta",
                className: "max-w-full whitespace-normal! text-center",
              })
        }
        href={props.download}
        onClick={(event) => {
          if (
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.altKey ||
            event.shiftKey
          )
            return;
          event.preventDefault();
          setOpen(true);
        }}
      >
        {props.makeMod ? (
          <>
            <IconPlus size={16} aria-hidden />
            {t("downloadPage.makeMod")}
          </>
        ) : props.mod ? (
          t("store.modDetail.get")
        ) : (
          t("downloadPage.getApp", { app: props.app.name })
        )}
      </a>
      <DialogContent
        data-store-app={props.app?.id}
        data-store-mod={props.mod?.id}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          trigger.current?.focus();
        }}
        className={
          "builder-brand-tokens max-h-[90dvh] overflow-y-auto rounded-2xl border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] text-[var(--b-text-primary)] shadow-xl" +
          (props.makeMod ? " p-6" : " max-w-[664px]! p-5 sm:p-7")
        }
      >
        <DialogClose
          className="absolute end-2 top-2 grid size-10 cursor-pointer place-items-center text-[var(--b-text-secondary)]"
          aria-label={t("search.close")}
        >
          <IconX size={20} aria-hidden />
        </DialogClose>
        <SetupSteps {...props} release={release} macKind={macKind} />
      </DialogContent>
    </Dialog>
  );
}
