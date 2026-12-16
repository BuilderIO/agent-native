import { useHousePart } from "@agent-native/toolkit/app/house";
import {
  IconBolt,
  IconChevronDown,
  IconChevronUp,
  IconStack2,
} from "@tabler/icons-react";
import { useId, type ReactNode } from "react";

import { ThreadActionKeycapTooltip } from "./ThreadActionKeycapTooltip";

type Direction = 1 | -1;

/** Conversation action cluster at the right edge of the thread title. */
export function MailThreadToolbar({
  label,
  commandLabel,
  previousLabel,
  nextLabel,
  onOpenCommand,
  onMove,
  showNavigation = true,
  children,
}: {
  label: string;
  commandLabel: string;
  previousLabel: string;
  nextLabel: string;
  onOpenCommand?: (() => void) | undefined;
  onMove?: ((direction: Direction) => void) | undefined;
  showNavigation?: boolean;
  children?: ReactNode;
}) {
  const toolbarPart = useHousePart("shell.toolbar");
  const groupLabelId = useId();
  const prevLabelId = useId();
  const nextLabelId = useId();
  return (
    <div
      className="mail-thread-toolbar"
      role="group"
      aria-labelledby={groupLabelId}
      {...toolbarPart}
    >
      <span id={groupLabelId} hidden>
        {label}
      </span>
      {children}
      <ThreadActionKeycapTooltip label={commandLabel} keycaps={["\u2318", "K"]}>
        <button
          type="button"
          className="mail-thread-toolbar-button"
          aria-label={commandLabel}
          disabled={!onOpenCommand}
          onClick={onOpenCommand}
        >
          <IconBolt
            className="mail-thread-command-modern"
            aria-hidden="true"
            strokeWidth={1.5}
          />
          <IconStack2
            className="mail-thread-command-legacy"
            aria-hidden="true"
            strokeWidth={1.5}
          />
        </button>
      </ThreadActionKeycapTooltip>
      {showNavigation ? (
        <span className="mail-thread-toolbar-nav">
          <ThreadActionKeycapTooltip label={previousLabel} keycaps={["K"]}>
            <button
              type="button"
              className="mail-thread-toolbar-nav-button"
              aria-labelledby={prevLabelId}
              disabled={!onMove}
              onClick={() => onMove?.(-1)}
            >
              <span id={prevLabelId} hidden>
                {previousLabel}
              </span>
              <IconChevronUp aria-hidden="true" strokeWidth={1.5} />
            </button>
          </ThreadActionKeycapTooltip>
          <ThreadActionKeycapTooltip label={nextLabel} keycaps={["J"]}>
            <button
              type="button"
              className="mail-thread-toolbar-nav-button"
              aria-labelledby={nextLabelId}
              disabled={!onMove}
              onClick={() => onMove?.(1)}
            >
              <span id={nextLabelId} hidden>
                {nextLabel}
              </span>
              <IconChevronDown aria-hidden="true" strokeWidth={1.5} />
            </button>
          </ThreadActionKeycapTooltip>
        </span>
      ) : null}
    </div>
  );
}
