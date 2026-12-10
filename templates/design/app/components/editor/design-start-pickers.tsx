import { trackEvent } from "@agent-native/core/client/analytics";
import { useT } from "@agent-native/core/client/i18n";
import {
  Autocomplete,
  AutocompleteCollection,
  AutocompleteEmpty,
  AutocompleteGroup,
  AutocompleteGroupLabel,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from "@agent-native/toolkit/ui/base-ui/autocomplete";
import { Badge } from "@agent-native/toolkit/ui/base-ui/badge";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { InputSlot } from "@agent-native/toolkit/ui/base-ui/input";
import {
  Popover,
  PopoverPopup,
  PopoverTrigger,
} from "@agent-native/toolkit/ui/base-ui/popover";
import {
  CheckIcon,
  ChevronDownIcon,
  LayoutIcon,
  MagnifyingGlassIcon,
} from "@radix-ui/react-icons";

import { TemplatePreview } from "@/components/templates/TemplatePreview";
import { cn } from "@/lib/utils";

export interface PromptTemplateOption {
  id: string;
  title: string;
  description?: string | null;
  category?: string;
  width?: number | null;
  height?: number | null;
  previewHtml?: string | null;
  isBuiltIn: boolean;
}

type TemplateEntry = {
  id: string | null;
  template: PromptTemplateOption | null;
};
type TemplateGroup = { value: string; items: TemplateEntry[] };

const toEntry = (template: PromptTemplateOption): TemplateEntry => ({
  id: template.id,
  template,
});

export function TemplatePickerControl({
  open,
  onOpenChange,
  options,
  loading,
  selectedId,
  onChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  options: PromptTemplateOption[];
  loading: boolean;
  selectedId: string | null;
  onChange: (id: string | null) => void;
}) {
  const t = useT();
  const selected = options.find((option) => option.id === selectedId) ?? null;
  const userTemplates = options.filter((option) => !option.isBuiltIn);
  const builtInTemplates = options.filter((option) => option.isBuiltIn);

  const choose = (id: string | null) => {
    const selectedTemplate = id
      ? options.find((option) => option.id === id)
      : null;
    trackEvent("design_template_selected", {
      app_name: "design",
      template_name: "design",
      template_source:
        id === null
          ? "blank"
          : selectedTemplate?.isBuiltIn
            ? "built_in"
            : "user",
    });
    onChange(id);
    onOpenChange(false);
  };

  const entryText = (entry: TemplateEntry) =>
    entry.template
      ? `${entry.template.title} ${entry.template.description ?? ""} ${entry.template.category ?? ""}`
      : t("promptDialog.blank");
  const groups: TemplateGroup[] = [
    { value: "", items: [{ id: null, template: null }] },
    ...(userTemplates.length > 0
      ? [
          {
            value: t("promptDialog.yourTemplates"),
            items: userTemplates.map(toEntry),
          },
        ]
      : []),
    ...(builtInTemplates.length > 0
      ? [
          {
            value: t("promptDialog.builtInTemplates"),
            items: builtInTemplates.map(toEntry),
          },
        ]
      : []),
  ];

  const item = (entry: TemplateEntry) => {
    const { template } = entry;
    return (
      <AutocompleteItem
        key={entry.id ?? "blank"}
        value={entry}
        onClick={() => choose(entry.id)}
        data-template-option={entry.id ?? "blank"}
      >
        {template ? (
          <TemplatePreview
            html={template.previewHtml}
            title={template.title}
            width={template.width}
            height={template.height}
            className="h-8 w-12 shrink-0 rounded-control border border-line bg-surface-sunken"
          />
        ) : (
          <span className="flex h-8 w-12 shrink-0 items-center justify-center rounded-control border border-line bg-surface-sunken text-fg-muted">
            <LayoutIcon />
          </span>
        )}
        <span className="min-w-0 flex-1 truncate">
          {template ? template.title : t("promptDialog.blank")}
        </span>
        {template?.isBuiltIn ? (
          <Badge>{t("promptDialog.builtIn")}</Badge>
        ) : null}
        {(template ? selectedId === template.id : !selectedId) ? (
          <CheckIcon className="shrink-0" />
        ) : null}
      </AutocompleteItem>
    );
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full min-w-0 justify-start"
            aria-label={t("promptDialog.chooseTemplate")}
            disabled={loading}
            data-template-picker-trigger
            color="gray"
          />
        }
      >
        {selected ? (
          <TemplatePreview
            html={selected.previewHtml}
            title={selected.title}
            width={selected.width}
            height={selected.height}
            className="h-4 w-7 shrink-0 rounded-control border border-line bg-surface-sunken"
          />
        ) : (
          <LayoutIcon className="shrink-0 text-fg-muted" />
        )}
        <span
          className={cn(
            "min-w-0 truncate",
            selected ? "text-fg" : "text-fg-muted",
          )}
        >
          {t("promptDialog.template")} ·{" "}
          {selected ? selected.title : t("promptDialog.blank")}
        </span>
        {selected?.isBuiltIn ? (
          <Badge>{t("promptDialog.builtIn")}</Badge>
        ) : null}
        <ChevronDownIcon className="ms-auto shrink-0 text-fg-muted" />
      </PopoverTrigger>
      <PopoverPopup
        align="start"
        side="top"
        sideOffset={8}
        data-agent-native-template-popover
      >
        <Autocomplete
          aria-label={t("promptDialog.searchTemplates")}
          items={groups}
          inline
          open
          autoHighlight="always"
          itemToStringValue={entryText}
        >
          <AutocompleteInput placeholder={t("promptDialog.searchTemplates")}>
            <InputSlot>
              <MagnifyingGlassIcon aria-hidden />
            </InputSlot>
          </AutocompleteInput>
          <AutocompleteEmpty>
            {t("promptDialog.noTemplatesFound")}
          </AutocompleteEmpty>
          <AutocompleteList>
            {(group: TemplateGroup) => (
              <AutocompleteGroup
                key={group.value || "blank"}
                items={group.items}
              >
                {group.value ? (
                  <AutocompleteGroupLabel>{group.value}</AutocompleteGroupLabel>
                ) : null}
                <AutocompleteCollection>{item}</AutocompleteCollection>
              </AutocompleteGroup>
            )}
          </AutocompleteList>
        </Autocomplete>
      </PopoverPopup>
    </Popover>
  );
}
