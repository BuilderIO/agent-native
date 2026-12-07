import { useT } from "@agent-native/core/client/i18n";
import { Button, IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";
import { ChevronDownIcon, Cross2Icon } from "@radix-ui/react-icons";
import type {
  InteractPin,
  InteractPinStyleProperty,
} from "@shared/interact-pins";
import { useMemo, useState, type ReactElement } from "react";

import { cn } from "@/lib/utils";

import type { InteractBatch } from "../domains/use-interact-batch";

const SUMMARY_BADGES = 5;

type InteractBatchSummaryModel = Pick<
  InteractBatch,
  | "pins"
  | "focus"
  | "remove"
  | "busy"
  | "canSave"
  | "saveCount"
  | "save"
  | "send"
>;

const PROPERTY_LABEL_KEYS: Record<InteractPinStyleProperty, string> = {
  fontFamily: "editPanel.labels.font",
  fontWeight: "editPanel.labels.weight",
  fontSize: "editPanel.labels.size",
  textAlign: "editPanel.labels.align",
  color: "editPanel.labels.color",
  lineHeight: "editPanel.labels.lineHeight",
  letterSpacing: "editPanel.labels.tracking",
  backgroundColor: "designEditor.interactBatch.fill",
  borderRadius: "editPanel.labels.radius",
  gap: "editPanel.labels.gap",
};

function PinNumber({
  number,
  small = false,
  className,
}: {
  number: number;
  small?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      data-interact-pin-number=""
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-fill-brand type-caption font-medium tabular-nums text-fg-on-brand",
        small
          ? "size-3.5 ring-1 ring-surface-raised"
          : "size-5 ring-2 ring-surface-raised",
        className,
      )}
    >
      {number}
    </span>
  );
}

export function InteractPinBadges({
  batch,
}: {
  batch: InteractBatch;
}): ReactElement | null {
  const t = useT();
  const shown = batch.pins.flatMap((pin, index) => {
    const rect = pin.id in batch.pinRects ? batch.pinRects[pin.id] : undefined;
    return rect ? [{ pin, number: index + 1, rect }] : [];
  });
  if (shown.length === 0) return null;
  return (
    <div
      data-interact-pins=""
      className="pointer-events-none fixed inset-0 z-[64]"
    >
      {shown.map(({ pin, number, rect }) => {
        return (
          <Button
            variant="ghost"
            color="gray"
            key={pin.id}
            type="button"
            data-interact-pin={number}
            aria-label={t("designEditor.interactBatch.pinLabel", {
              number,
              layer: pin.label,
            })}
            onClick={() => batch.focus(pin.id)}
            size="sm"
            className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2"
            style={{
              left: rect.left,
              top: rect.top,
            }}
          >
            <PinNumber number={number} />
          </Button>
        );
      })}
    </div>
  );
}

function usePinLines() {
  const t = useT();
  return (pin: InteractPin): string[] => {
    const lines = Object.entries(pin.styles).map(([property, change]) =>
      t("designEditor.interactBatch.change", {
        property: t(PROPERTY_LABEL_KEYS[property as InteractPinStyleProperty]),
        from: change.from || "–",
        to: change.to,
      }),
    );
    if (pin.text) lines.push(t("designEditor.interactBatch.textChange"));
    if (pin.note) lines.push(pin.note);
    return lines;
  };
}

export function useInteractBatchComposerHeader(
  active: boolean,
  batch: InteractBatch,
): ReactElement | null {
  const { pins, focus, remove, busy, canSave, saveCount, save, send } = batch;
  return useMemo(
    () =>
      active && pins.length > 0 ? (
        <InteractBatchSummary
          batch={{ pins, focus, remove, busy, canSave, saveCount, save, send }}
        />
      ) : null,
    [active, pins, focus, remove, busy, canSave, saveCount, save, send],
  );
}

export function InteractBatchSummary({
  batch,
}: {
  batch: InteractBatchSummaryModel;
}): ReactElement | null {
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  const linesFor = usePinLines();
  const count = batch.pins.length;
  if (count === 0) return null;
  const extra = count - SUMMARY_BADGES;
  return (
    <section
      data-interact-batch=""
      aria-label={t("designEditor.interactBatch.changes", { count })}
      className="flex w-full min-w-0 flex-col text-fg"
    >
      <div className="flex min-h-7 items-center gap-1.5">
        <span data-interact-batch-badges="" className="flex items-center">
          {batch.pins.slice(0, SUMMARY_BADGES).map((pin, index) => (
            <IconButton
              key={pin.id}
              type="button"
              size="sm"
              variant="ghost"
              color="gray"
              data-interact-batch-badge={index + 1}
              aria-label={t("designEditor.interactBatch.pinLabel", {
                number: index + 1,
                layer: pin.label,
              })}
              onClick={() => batch.focus(pin.id)}
              className={index > 0 ? "-ms-2" : "-ms-1"}
            >
              <PinNumber number={index + 1} small />
            </IconButton>
          ))}
        </span>
        {extra > 0 ? (
          <span className="type-caption tabular-nums text-fg-muted">
            {t("designEditor.interactBatch.more", { count: extra })}
          </span>
        ) : null}
        <Button
          variant="ghost"
          color="gray"
          type="button"
          data-interact-batch-toggle=""
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
          size="sm"
          className="min-w-0 gap-1"
        >
          <span className="truncate type-caption text-fg-muted">
            {t("designEditor.interactBatch.changes", { count })}
          </span>
          <ChevronDownIcon
            aria-hidden="true"
            className={cn(
              "shrink-0 text-fg-muted transition-transform duration-200 ease-out",
              expanded && "rotate-180",
            )}
          />
        </Button>
        <div className="ms-auto flex shrink-0 items-center gap-1.5">
          {batch.busy ? <Spinner /> : null}
          {batch.canSave ? (
            <Button
              type="button"
              size="sm"
              variant="soft"
              color="gray"
              data-interact-batch-save=""
              disabled={batch.busy}
              onClick={batch.save}
            >
              {t("designEditor.interactBatch.save", {
                count: batch.saveCount,
              })}
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            data-interact-batch-send=""
            disabled={batch.busy}
            onClick={batch.send}
          >
            {t("designEditor.interactBatch.send", { count })}
          </Button>
        </div>
      </div>
      {expanded ? (
        <ul
          data-interact-batch-list=""
          className="-mx-1.5 mt-1 max-h-[200px] overflow-y-auto"
        >
          {batch.pins.map((pin, index) => (
            <li key={pin.id} className="group flex items-center gap-1">
              <Button
                variant="ghost"
                color="gray"
                type="button"
                data-interact-batch-row={index + 1}
                onClick={() => batch.focus(pin.id)}
                size="sm"
                className="h-auto min-w-0 flex-1 justify-start gap-2 text-start"
              >
                <PinNumber number={index + 1} small className="ring-0" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate type-body">
                    {linesFor(pin).join(" · ")}
                  </span>
                  <span className="truncate type-caption text-fg-muted">
                    {pin.label}
                  </span>
                </span>
              </Button>
              <IconButton
                type="button"
                size="sm"
                variant="ghost"
                color="gray"
                aria-label={t("designEditor.interactBatch.remove", {
                  number: index + 1,
                })}
                onClick={() => batch.remove(pin.id)}
              >
                <Cross2Icon />
              </IconButton>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
