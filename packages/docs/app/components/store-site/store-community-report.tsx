import { useT } from "@agent-native/core/client/i18n";
import { IconX } from "@tabler/icons-react";
import { useId, useState, type FormEvent, type ReactElement } from "react";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";
import { Button, buttonClassName } from "../website-redesign/ds/button";
import {
  reportCommunityMod,
  type CommunityMod,
  type ReportResult,
} from "./store-community-mods";

const maxReason = 500;

export interface ReportTarget {
  id: string;
  revision: string;
  name: string;
}

/**
 * Reports one community revision to the Labs service that listed it.
 * The form collects only the reason text; nothing else leaves the browser.
 */
export function ReportCommunityListing({
  target,
  onReport,
  titleKey = "store.report.title",
  titleDefault = "Report this mod",
  sentBodyKey = "store.report.sentBody",
  sentBodyDefault = "We’ll review this revision. Reporting doesn’t change your installed copy; remove the mod in Agent-Native if you don’t want to keep it.",
  children,
}: {
  target: ReportTarget;
  onReport: (input: {
    id: string;
    revision: string;
    reason: string;
  }) => Promise<ReportResult>;
  titleKey?: string;
  titleDefault?: string;
  sentBodyKey?: string;
  sentBodyDefault?: string;
  children: ReactElement;
}) {
  const t = useT();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState<
    "idle" | "sending" | "sent" | "error" | "limit"
  >("idle");
  const tooShort = reason.trim().length < 3;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending" || tooShort) return;
    setStatus("sending");
    const result = await onReport({
      id: target.id,
      revision: target.revision,
      reason: reason.trim(),
    });
    setStatus(result === "ok" ? "sent" : result);
    if (result === "ok") setReason("");
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next && status !== "sending") setStatus("idle");
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="builder-brand-tokens max-h-[max(90dvh,20rem)] overflow-y-auto rounded-2xl border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] px-6 py-6 text-[var(--b-text-primary)] shadow-xl">
        <DialogClose
          aria-label={t("store.report.cancel", { defaultValue: "Cancel" })}
          className="absolute end-4 top-4 grid size-8 cursor-pointer place-items-center rounded-full text-[var(--b-text-secondary)] hover:bg-[var(--b-bg-raised)]"
        >
          <IconX aria-hidden size={18} />
        </DialogClose>
        {status === "sent" ? (
          <div className="flex flex-col gap-3">
            <DialogTitle className="m-0 pe-8 text-xl font-medium leading-tight tracking-tight">
              {t("store.report.sentTitle", {
                defaultValue: "Thanks for reporting",
              })}
            </DialogTitle>
            <DialogDescription className="m-0 text-base leading-relaxed text-[var(--b-text-secondary)]">
              {t(sentBodyKey, {
                defaultValue: sentBodyDefault,
              })}
            </DialogDescription>
            <div className="mt-2 flex justify-end">
              <DialogClose asChild>
                <Button variant="cta" icon={null}>
                  {t("store.report.done", { defaultValue: "Done" })}
                </Button>
              </DialogClose>
            </div>
          </div>
        ) : (
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => void submit(event)}
          >
            <div className="flex flex-col gap-2">
              <DialogTitle className="m-0 text-xl font-medium leading-tight tracking-tight">
                {t(titleKey, { defaultValue: titleDefault })}
              </DialogTitle>
              <DialogDescription className="m-0 text-base leading-relaxed text-[var(--b-text-secondary)]">
                {t("store.report.body", {
                  defaultValue: "Tell us what happened with {{name}}.",
                  name: target.name,
                })}
              </DialogDescription>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={id} className="sr-only">
                {t("store.report.reasonLabel", {
                  defaultValue: "What’s wrong?",
                })}
              </label>
              <textarea
                id={id}
                name="reason"
                required
                minLength={3}
                maxLength={maxReason}
                rows={4}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                aria-describedby={id + "-hint"}
                className="w-full resize-y focus-visible:border-[var(--b-text-primary)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--b-text-primary)] rounded-lg border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] p-2.5 text-base text-[var(--b-text-primary)]"
              />
              <p
                id={id + "-hint"}
                className="m-0 text-sm text-[var(--b-text-secondary)]"
              >
                {t("store.report.reasonHint", {
                  defaultValue: "Leave out passwords and private details.",
                })}
                {reason.length >= maxReason - 80 && (
                  <span className="ms-2 tabular-nums">
                    {reason.length} / {maxReason}
                  </span>
                )}
              </p>
            </div>
            {(status === "error" || status === "limit") && (
              <p role="alert" className="m-0 text-sm">
                {t(
                  status === "limit"
                    ? "store.report.limit"
                    : "store.report.error",
                  {
                    defaultValue:
                      status === "limit"
                        ? "Too many reports right now. Your text is still here; try again later."
                        : "We couldn’t send the report. Your text is still here; try again in a moment.",
                  },
                )}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <DialogClose
                className={buttonClassName({ variant: "tertiary" })}
                disabled={status === "sending"}
              >
                {t("store.report.cancel", { defaultValue: "Cancel" })}
              </DialogClose>
              <Button
                type="submit"
                variant="cta"
                icon={null}
                disabled={status === "sending" || tooShort}
                className="whitespace-normal!"
              >
                {t(
                  status === "sending"
                    ? "store.report.sending"
                    : "store.report.send",
                  {
                    defaultValue:
                      status === "sending" ? "Sending…" : "Send report",
                  },
                )}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function ReportCommunityMod({
  mod,
  children,
}: {
  mod: CommunityMod;
  children: ReactElement;
}) {
  return (
    <ReportCommunityListing target={mod} onReport={reportCommunityMod}>
      {children}
    </ReportCommunityListing>
  );
}
