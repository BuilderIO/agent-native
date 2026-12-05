import { useT } from "@agent-native/core/client/i18n";
import { useSession } from "@agent-native/core/client/use-session";
import { submitFeedbackForm } from "@agent-native/toolkit/app/feedback";
import { resolveFeedbackUrl } from "@agent-native/toolkit/app/feedback/FeedbackButton";
import { Button, IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { Input } from "@agent-native/toolkit/ui/base-ui/input";
import { Inline, Stack } from "@agent-native/toolkit/ui/base-ui/layout";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { TextArea } from "@agent-native/toolkit/ui/base-ui/text-area";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { IconCheck, IconMessageCircle } from "@tabler/icons-react";
import { useEffect, useRef, useState, type FormEvent } from "react";

const SUCCESS_CLOSE_MS = 1400;

export interface DesignFeedbackButtonProps {
  variant?: "sidebar" | "icon" | "text";
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
}

function isSyntheticAnonymousEmail(email: string | null | undefined) {
  return /^anon-[^\s@]+@agent-native\.com$/i.test(email ?? "");
}

export function DesignFeedbackButton(props: DesignFeedbackButtonProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const url = resolveFeedbackUrl(undefined, mounted ? undefined : null);
  if (!url) return null;
  return <FeedbackPopover {...props} url={url} />;
}

function FeedbackPopover({
  variant = "sidebar",
  side,
  align = "end",
  url,
}: DesignFeedbackButtonProps & { url: string }) {
  const t = useT();
  const { session } = useSession();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const openedAtRef = useRef(0);

  useEffect(() => {
    if (!open) return;
    openedAtRef.current = Date.now();
    setValue("");
    setHoneypot("");
    setSubmitting(false);
    setSubmitted(false);
    setError(null);
  }, [open]);

  useEffect(() => {
    if (!submitted) return;
    const timer = setTimeout(() => setOpen(false), SUCCESS_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [submitted]);

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (submitting) return;
    if (!value.trim()) {
      setError(t("feedback.emptyError"));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await submitFeedbackForm({
        url,
        value,
        openedAt: openedAtRef.current,
        honeypot,
        submitterEmail: isSyntheticAnonymousEmail(session?.email)
          ? null
          : session?.email,
      });
      setSubmitted(true);
    } catch (err) {
      setSubmitting(false);
      setError(err instanceof Error ? err.message : t("feedback.sendError"));
    }
  };

  const label = t("feedback.label");
  const trigger =
    variant === "icon" ? (
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <IconButton variant="ghost" color="gray" aria-label={label} />
              }
            />
          }
        >
          <IconMessageCircle aria-hidden="true" />
        </TooltipTrigger>
        <TooltipPopup side={side ?? "right"}>{label}</TooltipPopup>
      </Tooltip>
    ) : (
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            color="gray"
            className={
              variant === "sidebar" ? "w-full justify-start" : undefined
            }
          />
        }
      >
        {variant === "sidebar" ? (
          <IconMessageCircle aria-hidden="true" />
        ) : null}
        {label}
      </PopoverTrigger>
    );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {trigger}
      <PopoverPopup
        side={side ?? (variant === "sidebar" ? "top" : "bottom")}
        align={align}
        sideOffset={8}
        width="min(380px, calc(100vw - 32px))"
      >
        {submitted ? (
          <Stack gap={2} align="center" role="status">
            <IconCheck className="text-fg-brand" aria-hidden="true" />
            <Text as="p" textStyle="label" align="center">
              {t("feedback.success")}
            </Text>
          </Stack>
        ) : (
          <Stack
            gap={2}
            render={<form onSubmit={(event) => void submit(event)} />}
          >
            <TextArea
              value={value}
              onChange={(event) => setValue(event.target.value)}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === "Enter")
                  void submit();
              }}
              placeholder={t("feedback.placeholder")}
              aria-label={label}
              rows={5}
              maxLength={10000}
            />
            <Input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={honeypot}
              onChange={(event) => setHoneypot(event.target.value)}
              className="absolute -start-[10000px]"
            />
            <Inline justify="space-between" gap={3}>
              <Text
                as="p"
                size="1"
                color={error ? "danger" : "gray"}
                role={error ? "alert" : undefined}
              >
                {error ??
                  t("feedback.keyboardHint", {
                    shortcut: /Mac|iPhone|iPad/.test(navigator.userAgent)
                      ? "Cmd"
                      : "Ctrl",
                  })}
              </Text>
              <Button
                type="submit"
                loading={submitting}
                disabled={!value.trim()}
              >
                {submitting ? t("feedback.submitting") : t("feedback.submit")}
              </Button>
            </Inline>
          </Stack>
        )}
      </PopoverPopup>
    </Popover>
  );
}
