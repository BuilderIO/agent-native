import { useT } from "@agent-native/core/client/i18n";
import { AppSidebarNavItem } from "@agent-native/toolkit/app-shell";
import { IconSparkles } from "@tabler/icons-react";

export function CalendarAgentEntryRow({
  onOpenAgent,
}: {
  onOpenAgent: () => void;
}) {
  const t = useT();
  return (
    <AppSidebarNavItem
      className="calendar-nav calendar-agent-nav"
      label={t("calendarStudio.agentEntryLabel", { defaultValue: "Ask AI" })}
      title={t("calendarStudio.agentEntryTooltip", {
        defaultValue: "Chat with the assistant about your calendar",
      })}
      icon={<IconSparkles size={18} />}
      onClick={onOpenAgent}
    />
  );
}
