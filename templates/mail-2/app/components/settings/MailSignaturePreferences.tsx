import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";

import { useMailIdentityAliases } from "../../hooks/use-mail-identity-aliases";
import { MAIL_ADD_ACCOUNTS_PATH } from "../../lib/settings-panel-path";
import { cn } from "../../lib/utils";
import {
  hasGmailSignatureContent,
  sanitizeGmailSignatureHtml,
} from "../compose/use-account-signature";
import { Button } from "../ui/button";
import { Dialog, DialogContent } from "../ui/dialog";
import { DialogTitleRow } from "../ui/dialog-title-row";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { Skeleton } from "../ui/skeleton";
import { MailHouseSlotStyles } from "./AppSettingsSections";

import "./mail-signature-settings.css";

export interface MailSignaturePreferencesLabels {
  title: string;
  signatureFor: string;
  preview: string;
  editSignaturePrefix: string;
  addSignaturePrefix: string;
  gmailSettings: string;
  connectGmail: string;
  reloadSuffix: string;
  loadFailed: string;
  tryAgain: string;
  includeOnReplies: string;
  includeProductFooter: string;
  includeProductFooterDescription?: string;
  close?: string;
}

export interface MailSignaturePreferencesProps {
  accountEmail: string;
  includeOnReplies: boolean;
  includeProductFooter: boolean;
  labels: MailSignaturePreferencesLabels;
  onIncludeOnRepliesChange: (include: boolean) => void;
  onIncludeProductFooterChange: (include: boolean) => void;
  onClose?: () => void;
  returnFocusRef?: { readonly current: HTMLElement | null } | undefined;
}

export function gmailSettingsUrl(accountEmail: string): string {
  return `https://mail.google.com/mail/?authuser=${encodeURIComponent(accountEmail)}#settings/general`;
}

function GmailSettingsHint({
  accountEmail,
  labels,
  prefix,
}: {
  accountEmail: string;
  labels: MailSignaturePreferencesLabels;
  prefix: string;
}) {
  return (
    <>
      {prefix}{" "}
      <a
        className="text-[color:var(--mail-settings-link-foreground)] underline-offset-4 hover:underline"
        href={gmailSettingsUrl(accountEmail)}
        rel="noreferrer"
        target="_blank"
      >
        {labels.gmailSettings}
      </a>{" "}
      {labels.reloadSuffix}
    </>
  );
}

export function MailSignaturePreferences({
  accountEmail,
  includeOnReplies,
  includeProductFooter,
  labels,
  onIncludeOnRepliesChange,
  onIncludeProductFooterChange,
  onClose,
  returnFocusRef,
}: MailSignaturePreferencesProps) {
  const query = useMailIdentityAliases({
    accountEmail,
    enabled: Boolean(accountEmail),
    immediate: true,
  });
  const [selectedEmail, setSelectedEmail] = useState("");
  const [retrying, setRetrying] = useState(false);
  const retryingRef = useRef(false);
  const pickerRef = useRef<HTMLButtonElement>(null);
  const repliesRef = useRef<HTMLInputElement>(null);
  const footerRef = useRef<HTMLButtonElement>(null);
  const pendingInitialFocus = useRef(false);

  useEffect(() => {
    setSelectedEmail("");
  }, [accountEmail]);

  const handleRetry = () => {
    if (retryingRef.current || query.isFetching) return;
    retryingRef.current = true;
    setRetrying(true);
    void Promise.resolve(query.refetch()).finally(() => {
      retryingRef.current = false;
      setRetrying(false);
    });
  };

  const aliases = query.data?.aliases ?? [];
  const failed =
    query.isError || (query.data !== undefined && !query.data.aliases);
  const selected =
    aliases.find((alias) => alias.email === selectedEmail) ??
    aliases.find((alias) => alias.isDefault) ??
    aliases[0];
  const rawSignature = selected?.signature ?? "";
  const signatureHtml = useMemo(
    () => sanitizeGmailSignatureHtml(rawSignature),
    [rawSignature],
  );
  const hasSignature = hasGmailSignatureContent(signatureHtml);
  const loading = Boolean(accountEmail) && !failed && query.data === undefined;
  const emptyNotice = !loading && !failed && !hasSignature;

  useEffect(() => {
    if (loading || !pendingInitialFocus.current) return;
    pendingInitialFocus.current = false;
    if (document.activeElement !== footerRef.current) return;
    const target =
      aliases.length > 1
        ? pickerRef.current
        : hasSignature
          ? repliesRef.current
          : footerRef.current;
    target?.focus();
  }, [loading, aliases.length, hasSignature]);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose?.();
      }}
    >
      <DialogContent
        className="mail-signature-dialog w-[550px] max-w-[calc(100vw-32px)] gap-0 sm:max-w-[550px] px-8 pb-4 pt-[21px]"
        hideClose
        motion="instant"
        overlayClassName="mail-settings-dialog-overlay"
        onKeyDownCapture={() => {
          pendingInitialFocus.current = false;
        }}
        onPointerDownCapture={() => {
          pendingInitialFocus.current = false;
        }}
        onCloseAutoFocus={(event) => {
          const trigger = returnFocusRef?.current;
          if (!trigger?.isConnected) return;
          event.preventDefault();
          trigger.focus({ preventScroll: true });
        }}
        onOpenAutoFocus={(event) => {
          pendingInitialFocus.current = loading;
          const target =
            aliases.length > 1
              ? pickerRef.current
              : hasSignature
                ? repliesRef.current
                : footerRef.current;
          if (target) {
            event.preventDefault();
            target.focus();
          }
        }}
      >
        <MailHouseSlotStyles />
        <DialogTitleRow closeLabel={labels.close ?? "Close"}>
          {labels.title}
        </DialogTitleRow>
        {aliases.length > 1 ? (
          <label className="mt-6 flex items-center gap-3 text-sm text-foreground">
            <span className="shrink-0" data-signature-for-label>
              {labels.signatureFor}
            </span>
            <Select
              onValueChange={setSelectedEmail}
              value={selected?.email ?? ""}
            >
              <SelectTrigger
                ref={pickerRef}
                aria-label={labels.signatureFor.replace(/[:：]\s*$/, "")}
                data-signature-alias-picker
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {aliases.map((alias) => (
                  <SelectItem key={alias.email} value={alias.email}>
                    {alias.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        ) : (
          <div
            className="flex min-h-11 items-center gap-1.5 pt-6 text-[18px]"
            data-signature-account-row
          >
            <span
              className="shrink-0 text-[12px] leading-5 text-muted-foreground"
              data-signature-for-label
            >
              {labels.signatureFor}
            </span>
            <div
              className="w-fit text-[12px] font-bold text-[color:var(--mail-signature-account-color,hsl(var(--foreground)))]"
              data-signature-account-email
            >
              {selected?.email ?? accountEmail}
            </div>
          </div>
        )}
        <div
          aria-label={labels.preview}
          className={
            emptyNotice
              ? "mail-signature-dialog__signature mail-signature-dialog__signature--empty mt-4 border-dashed"
              : "mail-signature-dialog__signature mt-4 text-[18px]"
          }
          data-signature-preview
          role="region"
        >
          {loading ? (
            <Skeleton className="h-4 w-2/3" />
          ) : failed ? (
            <div className="flex flex-col items-start gap-2">
              <p
                className="m-0 text-sm leading-6 text-destructive"
                role="alert"
              >
                {labels.loadFailed}
              </p>
              <button
                className="text-sm text-primary underline-offset-4 hover:underline disabled:opacity-50"
                disabled={retrying || Boolean(query.isFetching)}
                type="button"
                onClick={handleRetry}
              >
                {labels.tryAgain}
              </button>
            </div>
          ) : hasSignature ? (
            <>
              <div
                className="mail-signature-dialog__content text-[18px] leading-6 text-foreground"
                dangerouslySetInnerHTML={{ __html: signatureHtml }}
              />
              <div className="mail-signature-dialog__overlay">
                <p className="m-0 text-[12px]">
                  <GmailSettingsHint
                    accountEmail={accountEmail}
                    labels={labels}
                    prefix={labels.editSignaturePrefix}
                  />
                </p>
              </div>
            </>
          ) : accountEmail ? (
            <p className="m-0 text-center text-[12px] leading-4 text-foreground">
              <GmailSettingsHint
                accountEmail={accountEmail}
                labels={labels}
                prefix={labels.addSignaturePrefix}
              />
            </p>
          ) : (
            <Button asChild size="sm" variant="outline">
              <Link to={MAIL_ADD_ACCOUNTS_PATH}>{labels.connectGmail}</Link>
            </Button>
          )}
        </div>
        <div className="mt-5 flex flex-col border-t border-border pt-[19px]">
          {hasSignature ? (
            <label
              className="mb-3 flex min-h-9 cursor-pointer items-center gap-3 py-1 text-sm text-foreground"
              htmlFor="mail-signature-replies"
            >
              <input
                ref={repliesRef}
                checked={includeOnReplies}
                className="size-4 accent-primary"
                id="mail-signature-replies"
                type="checkbox"
                onChange={(event) =>
                  onIncludeOnRepliesChange(event.currentTarget.checked)
                }
              />
              <span>{labels.includeOnReplies}</span>
            </label>
          ) : null}
          <button
            ref={footerRef}
            aria-pressed={includeProductFooter}
            className={cn(
              "-mx-8 flex h-11 w-[calc(100%+4rem)] cursor-pointer flex-col justify-center border-s-[3px] bg-[var(--mail-settings-footer-row-background)] pe-8 ps-[29px] text-start dark:bg-accent",
              includeProductFooter
                ? "border-s-primary"
                : "border-s-transparent",
            )}
            data-signature-footer-row
            id="mail-signature-footer"
            type="button"
            onClick={() => onIncludeProductFooterChange(!includeProductFooter)}
          >
            <div
              className="w-fit text-[12px] font-semibold leading-5 text-muted-foreground"
              data-signature-footer-title
            >
              {labels.includeProductFooter}
            </div>
            {labels.includeProductFooterDescription ? (
              <span
                className="text-[12px] leading-[15px] text-[color:var(--mail-settings-footer-description-foreground)]"
                data-signature-footer-description
              >
                {labels.includeProductFooterDescription}
              </span>
            ) : null}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
