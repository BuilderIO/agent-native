import { useT } from "@agent-native/core/client/i18n";
import { CommandMenu } from "@agent-native/toolkit/app/shared";

import { localizeMailCommandLabel } from "./command-labels";
import {
  resolveMailCommands,
  type MailCommandEligibilityContext,
} from "./command-registry";
import { ResolvedMailCommandRows } from "./ResolvedMailCommandRows";

export function MailSharedCommandMenu({
  open,
  onOpenChange,
  context,
  actions,
  placeholder,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  context: Partial<MailCommandEligibilityContext>;
  actions: Readonly<Record<string, () => void>>;
  placeholder: string;
}) {
  const t = useT();
  return (
    <CommandMenu
      open={open}
      onOpenChange={onOpenChange}
      placeholder={placeholder}
      clearSearchOnEscape
      showAgentFallback={false}
      renderResults={(query) => {
        const commands = resolveMailCommands(query, context, {
          localizeLabel: (label) => localizeMailCommandLabel(t, label),
        }).filter(({ command }) => Boolean(actions[command.id]));
        return (
          <ResolvedMailCommandRows
            commands={commands}
            disabledIds={new Set()}
            onActivate={(row) => actions[row.command.id]?.()}
          />
        );
      }}
    >
      {null}
    </CommandMenu>
  );
}
