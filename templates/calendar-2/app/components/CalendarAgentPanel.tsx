import { readAssistantChatComposerDraft } from "@agent-native/core/client/agent-chat";
import { useT } from "@agent-native/core/client/i18n";
import { AgentPanel } from "@agent-native/toolkit/app/chat/AgentPanel";
import type { AgentSuggestionInput } from "@agent-native/toolkit/composer";
import type { CalendarEvent } from "@shared/types";
import {
  IconCalendarSearch,
  IconClipboardList,
  IconSparkles,
  IconX,
} from "@tabler/icons-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";

import { createCalendarAgentChatTransport } from "@/components/calendar-agent-chat-transport";
import {
  CALENDAR_AGENT_STORAGE_KEY,
  CALENDAR_AGENT_THREAD_PARAM,
  calendarAgentOpenTabsKey,
} from "@/components/calendars/calendar-agent-params";
import { CalendarAgentDismissSurface } from "@/components/calendars/CalendarAgentDismissSurface";

import "./CalendarAgentSuggestions.css";

export { CALENDAR_AGENT_THREAD_PARAM };

function readRestorableDraftThreadId(browserTabId: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(
      calendarAgentOpenTabsKey(browserTabId),
    );
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const candidate = parsed[parsed.length - 1];
    if (typeof candidate !== "string") return null;
    const savedId = candidate.trim();
    if (!savedId) return null;
    return readAssistantChatComposerDraft(savedId) ? savedId : null;
  } catch {
    // coercion-ok: browser storage is optional and may be unavailable or malformed.
    return null;
  }
}

export interface CalendarAgentPanelProps {
  browserTabId: string;
  events: readonly CalendarEvent[];
  selectedEvent?: CalendarEvent | undefined;
  onClose?: (() => void) | undefined;
}

export function CalendarAgentPanel({
  browserTabId,
  onClose,
}: CalendarAgentPanelProps) {
  const t = useT();
  const closingRef = useRef(false);
  useEffect(() => {
    closingRef.current = false;
    return () => {
      closingRef.current = true;
    };
  }, []);
  const closePanel = useCallback(() => {
    closingRef.current = true;
    onClose?.();
  }, [onClose]);
  const location = useLocation();
  const navigate = useNavigate();
  const urlThreadId =
    new URLSearchParams(location.search)
      .get(CALENDAR_AGENT_THREAD_PARAM)
      ?.trim() || null;
  const [restoredDraftThreadId, setRestoredDraftThreadId] = useState<
    string | null
  >(() => (urlThreadId ? null : readRestorableDraftThreadId(browserTabId)));
  useEffect(() => {
    if (urlThreadId) setRestoredDraftThreadId(null);
  }, [urlThreadId]);
  const effectiveRouteThreadId = urlThreadId ?? restoredDraftThreadId;
  const suggestions = [
    {
      id: "calendar-week",
      label: t("calendarStudio.agentSuggestionWeek"),
      prompt: t("calendarStudio.agentSuggestionWeek"),
    },
    {
      id: "calendar-open-hour",
      label: t("calendarStudio.agentSuggestionOpenHour"),
      prompt: t("calendarStudio.agentSuggestionOpenHour"),
    },
    {
      id: "calendar-create",
      label: t("calendarStudio.agentSuggestionCreate"),
      prompt: t("calendarStudio.agentSuggestionCreate"),
    },
  ];

  const getThreadPath = useCallback(
    (threadId: string | null) => {
      const searchParams = new URLSearchParams(location.search);
      searchParams.delete("thread");
      searchParams.delete("threadId");
      if (threadId) {
        searchParams.set(CALENDAR_AGENT_THREAD_PARAM, threadId);
      } else {
        searchParams.delete(CALENDAR_AGENT_THREAD_PARAM);
      }
      const search = searchParams.toString();
      return `${location.pathname}${search ? `?${search}` : ""}${location.hash}`;
    },
    [location.hash, location.pathname, location.search],
  );

  const navigateToThreadPath = useCallback(
    (path: string, options?: { replace?: boolean }) => {
      if (closingRef.current) return;
      const queryPart = path.includes("?")
        ? (path.slice(path.indexOf("?") + 1).split("#")[0] ?? "")
        : "";
      if (!new URLSearchParams(queryPart).get(CALENDAR_AGENT_THREAD_PARAM)) {
        setRestoredDraftThreadId(null);
      }
      void navigate(path, { replace: options?.replace === true });
    },
    [navigate],
  );

  return (
    <CalendarAgentDismissSurface
      onClose={onClose ? closePanel : undefined}
      className="calendar-agent-panel-surface h-full min-h-0"
    >
      <AgentPanel
        defaultMode="chat"
        richTextEnabled={false}
        textBlockSeparator=""
        composerAttachmentsEnabled={false}
        showContextPicker={false}
        chatOnly
        enterSubmitMode="plain"
        restoreActiveThread={false}
        storageKey={CALENDAR_AGENT_STORAGE_KEY}
        browserTabId={browserTabId}
        createTransport={createCalendarAgentChatTransport}
        threadUrlSync={{
          routeThreadId: effectiveRouteThreadId,
          getPath: getThreadPath,
          navigate: navigateToThreadPath,
        }}
        showHeader={false}
        showPageHeader
        showPageHeaderWhenEmpty
        showPageNewChatButton
        newUiTabLabel={t("calendarStudio.agentNewChatTitle")}
        pageToolbarSlot={
          onClose ? (
            <button
              type="button"
              aria-label={t("calendarStudio.agentHideChat")}
              title={t("calendarStudio.agentHideChat")}
              onClick={closePanel}
              className="flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <IconX size={16} aria-hidden="true" />
            </button>
          ) : null
        }
        emptyStateText={t("calendarStudio.agentEmpty")}
        composerPlaceholder={t("calendarStudio.agentPlaceholder")}
        showModelSelector
        plusMenuMode="hidden"
        // The starters are the calendar's own rows; the generic context-derived prompts would
        // outrank them in the shared merge and, before the page context loads, hide them entirely.
        dynamicSuggestions={false}
        suggestions={suggestions}
        suggestionPlacement="empty-state"
        emptyStateSuggestionSize="comfortable"
        emptyStateSuggestionsLayout="stacked"
        renderEmptyStateSuggestion={(
          item: Exclude<AgentSuggestionInput, string>,
        ) => {
          const Icon =
            item.id === "calendar-week"
              ? IconCalendarSearch
              : item.id === "calendar-open-hour"
                ? IconSparkles
                : IconClipboardList;
          return (
            <span className="calendar-agent-suggestion-content">
              <Icon size={18} aria-hidden="true" />
              <span>{item.label}</span>
            </span>
          );
        }}
        className="calendar-agent-chat"
      />
    </CalendarAgentDismissSurface>
  );
}
