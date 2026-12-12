import { useT } from "@agent-native/core/client/i18n";
import {
  Autocomplete,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from "@agent-native/toolkit/ui/base-ui/autocomplete";
import { InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
import { CheckIcon, MagnifyingGlassIcon } from "@radix-ui/react-icons";
import { DESIGN_STYLES } from "@shared/design-harness/styles";
import { palettes } from "@shared/design-harness/tokens/palettes";

import type { DesignPromptSelection } from "./DesignPromptControls";

export default function DesignStyleList({
  selectedId,
  onSelect,
}: {
  selectedId: string | undefined;
  onSelect: (style: DesignPromptSelection["style"]) => void;
}) {
  const t = useT();
  const items = [
    { id: undefined, name: t("promptDialog.autoStyle"), palette: undefined },
    ...DESIGN_STYLES.map(({ id, name, defaults }) => ({
      id,
      name,
      palette: palettes[defaults.palette],
    })).sort((a, b) => a.name.localeCompare(b.name)),
  ];
  return (
    <Autocomplete
      aria-label={t("promptDialog.searchStyles")}
      items={items}
      inline
      open
      autoHighlight="always"
      itemToStringValue={(item) => item.name}
    >
      <AutocompleteInput
        autoFocus
        aria-label={t("promptDialog.searchStyles")}
        placeholder={t("promptDialog.searchStyles")}
      >
        <InputSlot>
          <MagnifyingGlassIcon aria-hidden="true" />
        </InputSlot>
      </AutocompleteInput>
      <AutocompleteEmpty>{t("promptDialog.noStyles")}</AutocompleteEmpty>
      <AutocompleteList className="max-h-[min(18rem,calc(var(--available-height,50vh)-4rem))]">
        {(item: (typeof items)[number]) => (
          <AutocompleteItem
            key={item.id ?? "auto"}
            value={item}
            onClick={() =>
              onSelect(item.id ? { id: item.id, name: item.name } : undefined)
            }
          >
            {item.palette && (
              <span
                aria-hidden="true"
                className="flex h-4 w-8 shrink-0 overflow-hidden rounded-sm border border-line"
              >
                <span
                  className="flex-1"
                  style={{ backgroundColor: item.palette["--color-primary"] }}
                />
                <span
                  className="flex-1"
                  style={{ backgroundColor: item.palette["--color-accent"] }}
                />
                <span
                  className="flex-1"
                  style={{ backgroundColor: item.palette["--color-text"] }}
                />
              </span>
            )}
            <span className="min-w-0 flex-1 truncate">{item.name}</span>
            {item.id === selectedId && (
              <CheckIcon className="shrink-0" aria-hidden="true" />
            )}
          </AutocompleteItem>
        )}
      </AutocompleteList>
    </Autocomplete>
  );
}
