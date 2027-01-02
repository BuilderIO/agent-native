import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  IconBrandAppleFilled,
  IconBrandWindowsFilled,
  IconCheck,
  IconX,
} from "@tabler/icons-react";
import { useId, useRef, useState, type FormEvent } from "react";

import { SITE_URL } from "../../seo";
import { useDesktopRelease } from "../desktop-download";
import { sitePathForLocale } from "../docs-locale";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "../ui/dialog";
import { Button, buttonClassName } from "../website-redesign/ds/button";
import { copyText } from "../website-redesign/ds/clipboard";
import { Input } from "../website-redesign/ds/input";
import { isLinuxOnly } from "./store-content";
import { readStoreDestination } from "./store-destination";
import { useModCopy } from "./store-mods-copy";
import { getLink } from "./store-setup";

function Platforms({
  windows,
  linuxOnly,
}: {
  windows: boolean | null;
  linuxOnly: boolean;
}) {
  const t = useT();

  return (
    <div className="flex items-start justify-center gap-6 text-sm">
      {(
        [
          ["macOS", IconBrandAppleFilled],
          ["Linux", null],
          ["Windows", IconBrandWindowsFilled],
        ] as const
      ).map(([name, Logo]) => {
        if (linuxOnly && name !== "Linux") return null;
        const pending = name === "Windows" && !windows;
        return (
          <div
            key={name}
            className={
              "flex flex-col items-center gap-1.5 " +
              (pending
                ? "text-[var(--b-text-secondary)]"
                : "text-[var(--b-text-primary)]")
            }
          >
            {Logo ? (
              <Logo size={28} aria-hidden />
            ) : (
              <span
                aria-hidden
                className="size-7 bg-current [mask:url(/store-preview/icons/linux.svg)_center/contain_no-repeat]"
              />
            )}
            {linuxOnly ? t("store.linuxOnly") : name}
            {pending && windows === false && (
              <span className="text-xs">{t("downloadPage.comingSoon")}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function DesktopLinkForm({
  hash,
  dialog = false,
  makeMod = false,
}: {
  hash: string;
  dialog?: boolean;
  makeMod?: boolean;
}) {
  const t = useT();
  const { locale } = useLocale();
  const id = useId();
  const copy = useModCopy();
  const destination = readStoreDestination(hash);
  const selection = destination?.mod
    ? copy.name(destination.mod.id) + " · " + destination.app.name
    : destination?.app.name;
  const [copied, setCopied] = useState<boolean>();
  const { windowsAvailable, emailAvailable } = useDesktopRelease(true);
  const [manual, setManual] = useState(false);
  const url = SITE_URL + sitePathForLocale("/download", locale) + hash;
  async function share() {
    try {
      await navigator.share({ title: "Agent-Native", url });
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError"))
        setManual(true);
    }
  }
  const [status, setStatus] = useState<
    "idle" | "busy" | "sent" | "error" | "limit"
  >("idle");
  const sending = useRef(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending.current) return;
    const email = String(
      new FormData(e.currentTarget).get("email") ?? "",
    ).trim();
    if (!email) return;
    sending.current = true;
    setStatus("busy");
    try {
      const response = await fetch("/api/desktop-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, hash, locale }),
        signal: AbortSignal.timeout(15000),
        redirect: "error",
      });
      if (response.status === 429) {
        setStatus("limit");
        return;
      }
      if (!response.ok || (await response.json()).ok !== true)
        throw new Error();
      setStatus("sent");
    } catch {
      setStatus("error");
    } finally {
      sending.current = false;
    }
  }
  const Title = dialog ? DialogTitle : "h1";
  const Description = dialog ? DialogDescription : "p";
  return (
    <div className="mx-auto flex w-full max-w-sm flex-col gap-5 text-center">
      <Title className="m-0 text-balance hyphens-none text-2xl font-medium leading-tight tracking-tight">
        {selection && (
          <span className="block [overflow-wrap:anywhere]">{selection}</span>
        )}
        <span
          className={
            selection
              ? "mt-1.5 block text-base font-normal tracking-normal text-[var(--b-text-secondary)]"
              : undefined
          }
        >
          {t("downloadPage.emailTitle").replace("Agent-Native", "Agent‑Native")}
        </span>
      </Title>
      {makeMod && (
        <p className="m-0 text-sm leading-relaxed text-[var(--b-text-secondary)]">
          {destination
            ? t("downloadPage.pickModApp", { app: destination.app.name })
            : t("downloadPage.pickMod")}{" "}
          {t("downloadPage.describeMod")}
        </p>
      )}
      <Platforms
        windows={windowsAvailable}
        linuxOnly={isLinuxOnly(destination?.app.id)}
      />
      <Description
        role={status === "sent" ? "status" : undefined}
        className="m-0 text-base leading-relaxed text-[var(--b-text-secondary)]"
      >
        {status === "sent" && (
          <IconCheck className="mx-auto mb-2" size={24} aria-hidden />
        )}
        {t(
          status === "sent"
            ? "downloadPage.emailSent"
            : emailAvailable === null
              ? "downloadPage.checkingRelease"
              : emailAvailable
                ? "downloadPage.emailHint"
                : "downloadPage.mobileTitle",
        )}
      </Description>
      {emailAvailable === false &&
        (typeof navigator.share === "function" && !manual ? (
          <Button
            type="button"
            variant="cta"
            icon={null}
            onClick={() => void share()}
          >
            {t("downloadPage.shareDesktop")}
          </Button>
        ) : (
          <>
            <Button
              type="button"
              variant="cta"
              icon={null}
              onClick={() => void copyText(url).then(setCopied)}
            >
              <span aria-live="polite">
                {t(copied ? "siteContent.copied" : "siteContent.copyLink")}
              </span>
            </Button>
            {copied === false && (
              <div className="grid gap-2 text-sm">
                <span role="alert">{t("siteContent.copyFailed")}</span>
                <textarea
                  aria-label={t("siteContent.copyLink")}
                  className="w-full resize-none rounded-[var(--b-radius)] border border-[var(--b-border-default)] p-2 text-base"
                  rows={4}
                  dir="ltr"
                  value={url}
                  readOnly
                  onFocus={(event) => event.currentTarget.select()}
                />
              </div>
            )}
          </>
        ))}
      {emailAvailable && status !== "sent" && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => void submit(event)}
        >
          <label htmlFor={id} className="sr-only">
            {t("downloadPage.emailAddress")}
          </label>
          <Input
            id={id}
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            placeholder={t("downloadPage.emailAddress")}
            readOnly={status === "busy"}
            style={{ fontSize: 16, minHeight: 44 }}
          />
          <Button
            variant="cta"
            type="submit"
            icon={null}
            disabled={status === "busy"}
            className="min-h-11 whitespace-normal!"
          >
            {t(
              status === "busy"
                ? "downloadPage.emailBusy"
                : "downloadPage.emailSend",
            )}
          </Button>
          {(status === "error" || status === "limit") && (
            <p role="alert" className="m-0 text-sm">
              {t(
                status === "limit"
                  ? "downloadPage.emailLimit"
                  : "downloadPage.emailError",
              )}
            </p>
          )}
        </form>
      )}
      {(emailAvailable === false ||
        status === "error" ||
        status === "limit") && (
        <a
          className="inline-flex min-h-11 items-center justify-center text-sm underline underline-offset-4"
          href={`mailto:?subject=${encodeURIComponent(selection || "Agent-Native")}&body=${encodeURIComponent(url)}`}
        >
          {t("downloadPage.mailApp")}
        </a>
      )}
    </div>
  );
}

export function DesktopLinkDialog({
  hash,
  label,
  makeMod = false,
  outline = makeMod,
  link,
}: {
  makeMod?: boolean;
  outline?: boolean | undefined;
  link?: boolean | undefined;
  hash: string;
  label: string;
}) {
  const t = useT();
  return (
    <Dialog>
      <DialogTrigger
        className={
          link
            ? getLink
            : buttonClassName({
                variant: outline ? "secondary" : "cta",
                className: "max-w-full whitespace-normal! text-center",
              })
        }
      >
        {label}
      </DialogTrigger>
      <DialogContent className="builder-brand-tokens max-h-[max(90dvh,20rem)] overflow-y-auto rounded-2xl border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] px-6 pb-6 pt-10 text-[var(--b-text-primary)] shadow-xl">
        <DialogClose
          className="absolute end-1 top-1 grid size-10 cursor-pointer place-items-center text-[var(--b-text-secondary)]"
          aria-label={t("search.close")}
        >
          <IconX size={20} aria-hidden />
        </DialogClose>
        <DesktopLinkForm hash={hash} dialog makeMod={makeMod} />
      </DialogContent>
    </Dialog>
  );
}
