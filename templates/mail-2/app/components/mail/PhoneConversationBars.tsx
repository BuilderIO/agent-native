import { useT } from "@agent-native/core/client/i18n";
import {
  IconArrowBackUp,
  IconArrowBackUpDouble,
  IconArrowForwardUp,
  IconArrowLeft,
  IconChevronDown,
  IconChevronLeft,
  IconDots,
  IconMessageCircle,
  IconMicrophone,
  IconSelector,
  IconSparkles,
} from "@tabler/icons-react";
import { useEffect, useRef, type ReactNode } from "react";
import { useLocation, useSearchParams } from "react-router";

import { useMailExperience } from "../experience/MailExperienceProvider";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { useIsNativeMobileApp } from "./PhoneHomeBar";
import {
  bindTouchGesture,
  createAxisGesture,
  swipeCommits,
} from "./touch-gesture";
import { usePhoneViewportQuery } from "./use-mail-viewport";

import "./phone-conversation-bars.css";

const DRAG_THRESHOLD_PX = 40;

/** True on a phone-width viewport; always false before hydration and in tests without matchMedia. */
export function usePhoneViewport() {
  return usePhoneViewportQuery();
}

export type PhoneReplyMode = "reply" | "replyAll" | "forward";

export function PhoneConversationTopBar({
  backLabel,
  askAiLabel,
  contactName,
  contactAddress,
  tablet = false,
  onBack,
}: {
  tablet?: boolean;
  backLabel: string;
  askAiLabel: string;
  contactName: string;
  contactAddress?: string | undefined;
  onBack: () => void;
}) {
  const location = useLocation();
  const [, setSearchParams] = useSearchParams();
  const nativeMobile = useIsNativeMobileApp();
  return (
    <div className="mail-phone-top" data-phone-conversation-top="">
      <Button
        variant="ghost"
        type="button"
        aria-label={backLabel}
        className="mail-phone-top-button"
        onClick={onBack}
      >
        {tablet ? (
          <IconChevronLeft aria-hidden="true" />
        ) : (
          <IconArrowLeft aria-hidden="true" />
        )}
      </Button>
      <Button
        variant="ghost"
        type="button"
        className="mail-phone-contact-pill"
        data-phone-contact-pill=""
        onClick={() =>
          setSearchParams(
            (previous) => {
              const next = new URLSearchParams(previous);
              next.set("panel", "contact");
              return next;
            },
            {
              replace: false,
              state: {
                ...(location.state && typeof location.state === "object"
                  ? location.state
                  : {}),
                mailBackStack: true,
                mailOverlayPushed: "contact",
              },
            },
          )
        }
      >
        <span className="mail-phone-contact-avatar" aria-hidden="true">
          {Array.from(contactName.trim())[0]?.toLocaleUpperCase()}
        </span>
        {contactAddress || contactName}
      </Button>
      {nativeMobile ? (
        <span className="mail-phone-top-button" aria-hidden="true" />
      ) : (
        <Button
          variant="ghost"
          type="button"
          aria-label={askAiLabel}
          title={askAiLabel}
          className="mail-phone-top-button"
          onClick={() =>
            setSearchParams(
              (previous) => {
                const next = new URLSearchParams(previous);
                next.set("askAi", "1");
                return next;
              },
              {
                replace: false,
                state: {
                  ...(location.state && typeof location.state === "object"
                    ? location.state
                    : {}),
                  mailBackStack: true,
                  mailOverlayPushed: "askAi",
                },
              },
            )
          }
        >
          {tablet ? (
            <IconSparkles aria-hidden="true" />
          ) : (
            <IconMessageCircle aria-hidden="true" />
          )}
        </Button>
      )}
    </div>
  );
}

export function PhoneTriagePill({
  label,
  moreLabel,
  onOpenCommand,
  onMove,
  tablet = false,
  children,
}: {
  tablet?: boolean;
  label: string;
  moreLabel: string;
  onOpenCommand?: (() => void) | undefined;
  /** Drag right goes to the previous conversation, drag left to the next. */
  onMove?: ((direction: 1 | -1) => void) | undefined;
  children?: ReactNode;
}) {
  const pillRef = useRef<HTMLDivElement>(null);
  const moveRef = useRef(onMove);
  moveRef.current = onMove;
  const suppressClick = useRef(false);
  useEffect(() => {
    const pill = pillRef.current;
    if (!pill) return;
    const gesture = createAxisGesture("x");
    return bindTouchGesture(pill, {
      begin(_target, x, y, time) {
        suppressClick.current = false;
        gesture.begin(x, y, time);
        return true;
      },
      move(x, y, time) {
        const sample = gesture.move(x, y, time);
        if (sample) suppressClick.current = true;
        return Boolean(sample);
      },
      end(time) {
        const sample = gesture.end(time);
        if (sample && swipeCommits(sample, DRAG_THRESHOLD_PX))
          moveRef.current?.(sample.dx > 0 ? -1 : 1);
      },
      cancel() {
        gesture.cancel();
      },
    });
  }, []);
  return (
    <div
      ref={pillRef}
      role="group"
      aria-label={label}
      className="mail-phone-pill"
      data-phone-triage-pill=""
      onKeyDownCapture={() => {
        suppressClick.current = false;
      }}
      onClickCapture={(event) => {
        if (suppressClick.current) {
          suppressClick.current = false;
          event.preventDefault();
          event.stopPropagation();
        }
      }}
    >
      {children}
      <Button
        variant="ghost"
        type="button"
        aria-label={moreLabel}
        disabled={!onOpenCommand}
        className="mail-phone-pill-button"
        onClick={onOpenCommand}
      >
        {tablet ? (
          <IconSelector aria-hidden="true" />
        ) : (
          <IconDots aria-hidden="true" />
        )}
      </Button>
    </div>
  );
}

const MODE_ICONS = {
  reply: IconArrowBackUp,
  replyAll: IconArrowBackUpDouble,
  forward: IconArrowForwardUp,
} as const;

export function PhoneQuickReply({
  mode,
  modes,
  labels,
  modeOptionsLabel,
  disabled,
  tablet = false,
  onOpen,
  onSelectMode,
}: {
  tablet?: boolean;
  mode: PhoneReplyMode;
  modes: readonly PhoneReplyMode[];
  labels: Record<PhoneReplyMode, string>;
  modeOptionsLabel?: string | undefined;
  disabled: boolean;
  onOpen: () => void;
  onSelectMode: (mode: PhoneReplyMode) => void;
}) {
  const CurrentModeIcon = MODE_ICONS[mode];
  const t = useT();
  const referenceProfile = useMailExperience()?.data?.profile === "reference";
  const referenceReplyAll = tablet && referenceProfile && mode === "replyAll";
  const fieldLabel = referenceReplyAll
    ? t("mail.thread.quickReply")
    : labels[mode];
  return (
    <div className="mail-phone-quick-reply" data-phone-quick-reply="">
      {tablet ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              type="button"
              aria-label={modeOptionsLabel}
              disabled={disabled}
              className="mail-duo-reply-mode"
            >
              <CurrentModeIcon aria-hidden="true" />
              <IconChevronDown aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start">
            {modes.map((candidate) => (
              <DropdownMenuItem
                key={candidate}
                onSelect={() => onSelectMode(candidate)}
              >
                {labels[candidate]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      <button
        type="button"
        className="mail-phone-quick-reply-field"
        aria-label={tablet ? fieldLabel : undefined}
        data-phone-quick-reply-field=""
        disabled={disabled}
        onClick={onOpen}
      >
        {fieldLabel}
      </button>
      <div className="mail-phone-quick-reply-modes">
        {tablet && referenceProfile ? (
          <span className="mail-phone-quick-reply-mic" aria-hidden="true">
            <IconMicrophone />
          </span>
        ) : null}
        {(tablet ? [] : modes).map((candidate) => {
          const Icon = MODE_ICONS[candidate];
          return (
            <Button
              key={candidate}
              variant="ghost"
              type="button"
              aria-label={labels[candidate]}
              title={labels[candidate]}
              aria-pressed={candidate === mode}
              disabled={disabled}
              className="mail-phone-pill-button"
              onClick={() => onSelectMode(candidate)}
            >
              <Icon aria-hidden="true" />
            </Button>
          );
        })}
      </div>
    </div>
  );
}
