import { useModsCommand } from "@agent-native/toolkit/app/house/mods-provider";
import { useT } from "@agent-native/core/client/i18n";
import { sonnerToast } from "@/components/ui/sonner";

export function useCalendarModsCommand(): {
  label: string;
  onSelect: () => void;
} | null {
  const t = useT();
  const command = useModsCommand();
  if (!command) return null;
  return {
    label: t(
      command.turn === "on"
        ? "calendarStudio.turnModsOn"
        : "calendarStudio.turnModsOff",
    ),
    onSelect: () =>
      void command
        .toggle()
        .catch(() =>
          sonnerToast.error(t("calendarSilentPrep.saveSettingFailed")),
        ),
  };
}
