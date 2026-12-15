import { useT } from "@agent-native/core/client/i18n";
import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Tooltip,
  TooltipPopup,
  TooltipTrigger,
} from "@agent-native/toolkit/ui/base-ui/tooltip";
import { MoonIcon, SunIcon } from "@radix-ui/react-icons";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

export function ThemeToggle({ className }: { className?: string }) {
  const t = useT();
  const { resolvedTheme, setTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <IconButton
            variant="ghost"
            aria-label={t("root.toggleTheme")}
            onClick={() => setTheme(isDark ? "light" : "dark")}
            className={className}
            color="gray"
          />
        }
      >
        {mounted && isDark ? <SunIcon /> : <MoonIcon />}
      </TooltipTrigger>
      <TooltipPopup>{t("root.toggleTheme")}</TooltipPopup>
    </Tooltip>
  );
}
