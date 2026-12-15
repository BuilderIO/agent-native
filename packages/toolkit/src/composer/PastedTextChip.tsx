import type { Attachment } from "@assistant-ui/react";
import { IconClipboardText, IconX } from "@tabler/icons-react";
import { useEffect, useState } from "react";

import { Button, IconButton } from "../ui/base-ui/button.js";
import {
  Popover,
  PopoverClose,
  PopoverPopup,
  PopoverTitle,
  PopoverTrigger,
} from "../ui/base-ui/popover.js";
import { cn } from "../utils.js";
import { countLines, unwrapAttachmentEnvelope } from "./pasted-text.js";
import { useComposerRuntimeAdapters } from "./runtime-adapters.js";

function readAttachmentText(attachment: Attachment): Promise<string> | string {
  if ("file" in attachment && attachment.file instanceof File) {
    return attachment.file.text();
  }
  const textPart = attachment.content?.find(
    (p): p is { type: "text"; text: string } =>
      p.type === "text" && "text" in p && typeof p.text === "string",
  );
  return textPart ? unwrapAttachmentEnvelope(textPart.text) : "";
}

function usePastedAttachmentText(attachment: Attachment): {
  text: string;
  lines: number;
  chars: number;
} {
  const [text, setText] = useState("");

  useEffect(() => {
    let cancelled = false;
    const result = readAttachmentText(attachment);
    if (typeof result === "string") {
      setText(result);
      return;
    }
    result
      .then((value) => {
        if (!cancelled) setText(value);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [attachment]);

  return { text, lines: countLines(text), chars: text.length };
}

export interface PastedTextChipProps {
  attachment: Attachment;
  onRemove?: (id: string) => void;
  compact?: boolean;
}

export function PastedTextChip({
  attachment,
  onRemove,
  compact = false,
}: PastedTextChipProps) {
  const [open, setOpen] = useState(false);
  const { text, lines, chars } = usePastedAttachmentText(attachment);
  const adapters = useComposerRuntimeAdapters();
  const t = adapters.translate!;
  const formatNumber = adapters.formatNumber!;

  const lineSummary = t("agentChat.pastedText.lines", {
    count: lines,
    formattedCount: formatNumber(lines),
    defaultValue: `${lines} lines`,
  });
  const charSummary = t("agentChat.pastedText.characters", {
    count: chars,
    formattedCount: formatNumber(chars),
    defaultValue: `${chars} chars`,
  });
  const summary = lines > 0 ? lineSummary : charSummary;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {/* Remove stays outside the trigger: a control in a button is unreachable. */}
      <span className="relative inline-flex">
        <PopoverTrigger
          render={
            <Button
              type="button"
              variant="surface"
              color="gray"
              size={compact ? "sm" : "md"}
              className="group relative text-start"
              aria-label={t("agentChat.pastedText.preview", {
                defaultValue: "Preview pasted text",
              })}
            >
              <span
                className={cn(
                  "flex shrink-0 items-center justify-center rounded-control bg-surface-canvas text-fg-muted",
                  compact ? "h-6 w-6" : "h-8 w-8",
                )}
              >
                <IconClipboardText
                  className={compact ? "h-3.5 w-3.5" : "h-4 w-4"}
                />
              </span>
              <span className={cn("min-w-0 flex-1 py-1", onRemove && "pe-5")}>
                <span className="block truncate font-medium">
                  {t("agentChat.pastedText.title", {
                    defaultValue: "Pasted text",
                  })}
                </span>
                <span className="block agent-kit-caption-copy text-fg-muted">
                  {summary}
                </span>
              </span>
            </Button>
          }
        />
        {onRemove && (
          <IconButton
            color="gray"
            variant="ghost"
            size="sm"
            type="button"
            data-agent-composer-slot="attachment-remove"
            onClick={() => onRemove(attachment.id)}
            aria-label={t("agentChat.pastedText.remove", {
              defaultValue: "Remove pasted text",
            })}
            className={cn(
              "absolute end-1.5 shrink-0",
              compact ? "top-1/2 -translate-y-1/2" : "top-1.5",
            )}
          >
            <IconX className="h-3 w-3" />
          </IconButton>
        )}
      </span>
      <PopoverPopup
        side="top"
        align="start"
        sideOffset={6}
        collisionPadding={12}
        width="min(560px, calc(100vw - 32px))"
        padding="none"
      >
        <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <IconClipboardText className="h-4 w-4 shrink-0 text-fg-muted" />
            <PopoverTitle className="min-w-0 truncate">
              {t("agentChat.pastedText.title", {
                defaultValue: "Pasted text",
              })}
            </PopoverTitle>
            <span className="agent-kit-caption-copy text-fg-muted shrink-0">
              {lineSummary} · {charSummary}
            </span>
          </div>
          <PopoverClose
            render={
              <IconButton
                type="button"
                size="sm"
                variant="ghost"
                color="gray"
              />
            }
            aria-label={t("agentChat.composer.closePreview", {
              defaultValue: "Close preview",
            })}
          >
            <IconX aria-hidden />
          </PopoverClose>
        </div>
        <pre className="max-h-[60vh] overflow-auto px-3 py-2 text-xs leading-[1.5] whitespace-pre-wrap break-words font-mono text-fg">
          {text}
        </pre>
      </PopoverPopup>
    </Popover>
  );
}
