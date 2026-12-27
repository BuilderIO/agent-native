import { useT } from "@agent-native/core/client/i18n";
import { useId, useState, type FormEvent } from "react";

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";
import { Button } from "../website-redesign/ds/button";
import { reportCommunityMod, type CommunityMod } from "./store-community-mods";

const maxReason = 500;

/**
 * Reports one community revision to the same Labs service that listed it.
 * The form collects only the reason text; nothing else leaves the browser.
 */
export function ReportCommunityMod({ mod }: { mod: CommunityMod }) {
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
    const result = await reportCommunityMod({
      id: mod.id,
      revision: mod.revision,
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
      <DialogTrigger className="inline-flex min-h-11 cursor-pointer items-center rounded-lg px-2 text-sm font-medium text-[var(--b-text-secondary)] underline-offset-4 hover:text-[var(--b-text-primary)] hover:underline sm:min-h-0">
        {t("store.report.button", { defaultValue: "Report" })}
      </DialogTrigger>
      <DialogContent className="builder-brand-tokens max-h-[90dvh] overflow-y-auto rounded-2xl border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] px-6 py-6 text-[var(--b-text-primary)] shadow-xl">
        {status === "sent" ? (
          <div className="flex flex-col gap-3">
            <DialogTitle className="m-0 text-xl font-medium leading-tight tracking-tight">
              {t("store.report.sentTitle", {
                defaultValue: "Thanks for reporting",
              })}
            </DialogTitle>
            <DialogDescription className="m-0 text-base leading-relaxed text-[var(--b-text-secondary)]">
              {t("store.report.sentBody", {
                defaultValue:
                  "We’ll review this revision. Reporting doesn’t change your installed copy; remove the mod in Agent-Native if you don’t want to keep it.",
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
                {t("store.report.title", { defaultValue: "Report this mod" })}
              </DialogTitle>
              <DialogDescription className="m-0 text-base leading-relaxed text-[var(--b-text-secondary)]">
                {t("store.report.body", {
                  defaultValue:
                    "Tell us what’s wrong with this revision of {{name}}. We’ll review it and can block it if needed.",
                  name: mod.name,
                })}
              </DialogDescription>
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={id} className="text-sm font-medium">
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
                placeholder={t("store.report.reasonPlaceholder", {
                  defaultValue: "Describe the problem with this revision.",
                })}
                className="w-full resize-y rounded-lg border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] p-2.5 text-base text-[var(--b-text-primary)]"
              />
              <p
                id={id + "-hint"}
                className="m-0 text-sm text-[var(--b-text-secondary)]"
              >
                {t("store.report.reasonHint", {
                  defaultValue:
                    "Don’t include passwords, tokens, or private details. {{count}} of {{max}} characters.",
                  count: reason.trim().length,
                  max: maxReason,
                })}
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
                className="inline-flex min-h-11 cursor-pointer items-center rounded-lg px-3 text-sm font-medium hover:bg-[var(--b-bg-raised)] sm:min-h-0"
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
