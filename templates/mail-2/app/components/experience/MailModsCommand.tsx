import { useT } from "@agent-native/core/client/i18n";
import { useModsCommand } from "@agent-native/toolkit/app/house/mods-provider";
import { toast } from "sonner";

import { PaletteCommandItem } from "../mail/command-palette/PaletteCommandItem";
import { CommandGroup } from "../ui/command";

export function MailModsCommand({
  query,
  onClose,
  highlightedPaletteId,
}: {
  query: string;
  onClose: () => void;
  highlightedPaletteId: string | null;
}) {
  const command = useModsCommand();
  const t = useT();
  if (!command) return null;
  const label = t(
    command.turn === "on" ? "experience.turnModsOn" : "experience.turnModsOff",
  );
  if (!label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
    return null;
  return (
    <CommandGroup heading={t("mail.botWhisper.mods")}>
      <PaletteCommandItem
        paletteId="experience.mods"
        highlightedPaletteId={highlightedPaletteId}
        value={label}
        onSelect={() => {
          onClose();
          void command
            .toggle()
            .catch(() => toast.error(t("experience.switchFailed")));
        }}
      >
        {label}
      </PaletteCommandItem>
    </CommandGroup>
  );
}
