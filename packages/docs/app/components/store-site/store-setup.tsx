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
import { useStorePath } from "./store-site-flag";
import { AppIcon } from "./store-tiles";

type SetupProps = (
  | { makeMod: true; app: App | undefined; search?: never }
  | { makeMod?: false; app: App; search: boolean }
) & {
  desktop: string;
  download: string;
};
const secondary =
  "text-sm text-[var(--b-text-secondary)] underline-offset-4 hover:underline";

function SetupSteps({
  makeMod,
  app,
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
  const steps = makeMod
    ? [
        selected ? t(selected.installHelpKey) : t("downloadPage.openInstaller"),
        app ? t("downloadPage.pickModApp", name) : t("downloadPage.pickMod"),
        t("downloadPage.describeMod"),
      ]
    : selected
      ? [t(selected.installHelpKey), t("downloadPage.returnHere", name)]
      : [];
  function started(option: DownloadOption) {
    setSelected(option);
    trackEvent("desktop_download", {
      channel,
      platform: option.platform,
      arch: option.kind,
      label: t(option.primaryLabelKey),
    });
  }
  return (
    <>
      <div className="flex items-center gap-3 pe-7">
        {app && <AppIcon app={app} size={48} />}
        <DialogTitle className="m-0 text-2xl font-medium tracking-tight">
          {makeMod
            ? t("downloadPage.makeMod")
            : t("downloadPage.setupApp", name)}
        </DialogTitle>
      </div>
      <DialogDescription
        className={
          makeMod && !selected
            ? "sr-only"
            : "mt-3 text-base leading-relaxed text-[var(--b-text-secondary)]"
        }
      >
        {selected
          ? t("downloadPage.downloading")
          : makeMod
            ? t("downloadPage.describeMod")
            : t("downloadPage.setupIntro", name)}
      </DialogDescription>
      <div
        aria-live="polite"
        className="mt-5 border-t border-[var(--b-border-subtle)] pt-5"
      >
        {steps.length > 0 && (
          <ol className="m-0 grid list-none gap-4 mb-6 p-0">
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
        )}
        {selected ? (
          <Button
            className="w-full whitespace-normal! text-center"
            href={desktop}
            variant="cta"
          >
            {makeMod
              ? t("downloadPage.openMods")
              : search
                ? t("downloadPage.findApp", name)
                : t("downloadPage.continueApp", name)}
          </Button>
        ) : (
          <>
            {!manifest ? (
              manifestError ? (
                <div role="alert">
                  {t("downloadPage.loadError")}{" "}
                  <button className="cursor-pointer underline" onClick={retry}>
                    {t("downloadPage.retry")}
                  </button>
                </div>
              ) : (
                t("downloadPage.checkingRelease")
              )
            ) : !primary ? (
              <p>{t("downloadPage.unavailable")}</p>
            ) : (
              <>
                <Button
                  variant="cta"
                  icon={IconDownload}
                  className="w-full whitespace-normal! text-center"
                  href={primary.asset.url}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => started(primary)}
                >
                  {t(primary.primaryLabelKey)}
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
                    {t(option.primaryLabelKey)}
                  </a>
                ))}
                {platform === "mac" && !macKind && choices.length > 1 && (
                  <p className="mt-3 text-sm text-[var(--b-text-secondary)]">
                    {t("downloadPage.chooseMac")}
                  </p>
                )}
              </>
            )}
          </>
        )}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--b-border-subtle)] pt-4">
        {selected ? (
          <a
            href={selected.asset.url}
            target="_blank"
            rel="noreferrer"
            onClick={() => started(selected)}
            className={secondary}
          >
            {t("downloadPage.downloadAgain")}
          </a>
        ) : (
          <a className={secondary} href={desktop}>
            {makeMod
              ? t("downloadPage.openMods")
              : t("downloadPage.alreadyInstalled")}
          </a>
        )}
        <a
          href={download}
          className={secondary + " inline-flex items-center gap-1"}
        >
          {t("downloadPage.otherDownloads")}
          <IconArrowUpRight size={14} aria-hidden />
        </a>
      </div>
    </>
  );
}

export function StoreSetup(props: SetupProps) {
  const path = useStorePath();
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
        className={buttonClassName({
          variant: "cta",
          className: "max-w-full whitespace-normal! text-center",
        })}
        href={
          props.makeMod
            ? path("/docs/mods") + "#make-your-own-mod"
            : props.download
        }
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
        ) : (
          t("downloadPage.getApp", { app: props.app.name })
        )}
      </a>
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          trigger.current?.focus();
        }}
        className="builder-brand-tokens max-h-[90dvh] overflow-y-auto rounded-2xl border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] p-6 text-[var(--b-text-primary)] shadow-xl"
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
