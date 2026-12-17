import { useT } from "@agent-native/core/client/i18n";
import { CommandMenu } from "@agent-native/toolkit/app/shared";
import {
  IconCalendarPlus,
  IconMoon,
  IconPalette,
  IconPuzzle,
  IconSearch,
  IconSun,
} from "@tabler/icons-react";
import { useTheme } from "next-themes";
import { useNavigate } from "react-router";

import { useCalendarModsCommand } from "@/lib/use-mods-command";
import { useSkinCommand } from "@/lib/use-skin-command";

import changelog from "../../CHANGELOG.md?raw";
import { CalendarHouseCommandMenu } from "./command-menu/CalendarHouseCommandMenu";

function ThemeToggleItem() {
  const { resolvedTheme, setTheme } = useTheme();
  const t = useT();
  const isDark = resolvedTheme === "dark";
  return (
    <CommandMenu.Item onSelect={() => setTheme(isDark ? "light" : "dark")}>
      {isDark ? <IconSun size={16} /> : <IconMoon size={16} />}
      {isDark
        ? t("calendarStudio.lightAppearance")
        : t("calendarStudio.darkAppearance")}
    </CommandMenu.Item>
  );
}

export default function CalendarRouteCommandMenu({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useT();
  const navigate = useNavigate();
  const skinCommand = useSkinCommand();
  const modsCommand = useCalendarModsCommand();
  return (
    <CalendarHouseCommandMenu
      open={open}
      onOpenChange={onOpenChange}
      placeholder={t("calendarStudio.commandPlaceholder")}
      changelog={changelog}
    >
      <CommandMenu.Group heading={t("calendarStudio.calendarActions")}>
        <CommandMenu.Item onSelect={() => navigate("/event/create")}>
          <IconCalendarPlus size={16} />
          {t("calendarStudio.commandCreateEvent")}
        </CommandMenu.Item>
        <CommandMenu.Item onSelect={() => navigate("/search")}>
          <IconSearch size={16} />
          {t("calendarStudio.searchEvents")}
        </CommandMenu.Item>
      </CommandMenu.Group>
      <CommandMenu.Group heading={t("calendarStudio.appearance")}>
        <ThemeToggleItem />
        {skinCommand ? (
          <CommandMenu.Item onSelect={skinCommand.onSelect}>
            <IconPalette size={16} />
            {skinCommand.label}
          </CommandMenu.Item>
        ) : null}
        {modsCommand ? (
          <CommandMenu.Item onSelect={modsCommand.onSelect}>
            <IconPuzzle size={16} />
            {modsCommand.label}
          </CommandMenu.Item>
        ) : null}
      </CommandMenu.Group>
    </CalendarHouseCommandMenu>
  );
}
