import { Switch } from "@/components/ui/switch";
import { isMacPlatform } from "@/lib/platform";

import { SettingsRow } from "./settings-ui";

export function MuteWhileDictatingRow({
  checked,
  onCheckedChange,
}: {
  checked: boolean;
  onCheckedChange: (enabled: boolean) => void;
}) {
  if (!isMacPlatform()) return null;
  return (
    <SettingsRow
      label="Mute sound while dictating"
      description="Mutes music and videos while you speak"
      control={
        <Switch
          checked={checked}
          onCheckedChange={onCheckedChange}
          aria-label="Mute sound while dictating"
        />
      }
    />
  );
}
