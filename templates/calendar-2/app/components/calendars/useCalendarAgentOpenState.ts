import { useEffect, useState } from "react";

export type CalendarSidebarTab = "current" | "agent";

export function useCalendarAgentOpenState({
  enabled,
  confirmedOff,
  agentThreadId,
  clearAgentThread,
}: {
  enabled: boolean;
  confirmedOff: boolean;
  agentThreadId: string | null;
  clearAgentThread: () => void;
}) {
  const [requestedTab, setActiveTab] = useState<CalendarSidebarTab>(() =>
    agentThreadId ? "agent" : "current",
  );
  const [settingsAgentRequested, setSettingsAgentOpen] = useState(false);
  useEffect(() => {
    if (!confirmedOff) return;
    setActiveTab("current");
    setSettingsAgentOpen(false);
    if (agentThreadId) clearAgentThread();
  }, [
    agentThreadId,
    clearAgentThread,
    confirmedOff,
    requestedTab,
    settingsAgentRequested,
  ]);
  return {
    activeTab: enabled ? requestedTab : ("current" as const),
    setActiveTab,
    settingsAgentOpen: enabled && settingsAgentRequested,
    setSettingsAgentOpen,
  };
}
