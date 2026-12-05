import { useActionQuery } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@agent-native/toolkit/ui/base-ui/item";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import { isBoardFile } from "@shared/board-file";
import { IconChevronDown, IconChevronUp } from "@tabler/icons-react";
import { useState } from "react";

import { type PromptTemplateOption } from "@/components/editor/design-start-pickers";
import { TemplatePreview } from "@/components/templates/TemplatePreview";

const COLLAPSED_COUNT = 3;

function subtitleFor(template: PromptTemplateOption): string | null {
  if (template.width && template.height) {
    return `${template.width} × ${template.height}`;
  }
  return template.category ?? null;
}

export interface FirstRunStartProps {
  knownFiles: readonly { filename: string }[] | undefined;
  canEditDesign: boolean;
  applyingTemplateId: string | null;
  onPickTemplate: (templateId: string) => void;
}

export function FirstRunStart({
  knownFiles,
  canEditDesign,
  applyingTemplateId,
  onPickTemplate,
}: FirstRunStartProps) {
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  const eligible =
    canEditDesign &&
    knownFiles !== undefined &&
    knownFiles.every((file) => isBoardFile(file.filename));
  const templatesQuery = useActionQuery(
    "list-design-templates",
    { includePreview: "true" },
    { enabled: eligible },
  );
  if (!eligible) return null;

  const templates = templatesQuery.data?.templates ?? [];
  const busy = applyingTemplateId !== null;
  const shown = expanded ? templates : templates.slice(0, COLLAPSED_COUNT);
  const hasMore = templates.length > COLLAPSED_COUNT;

  return (
    <div
      data-design-first-run
      className="mx-auto flex w-full max-w-[260px] flex-col gap-2 pt-1"
      aria-busy={busy}
    >
      {templatesQuery.isLoading
        ? Array.from({ length: COLLAPSED_COUNT }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))
        : shown.map((template) => (
            <Item
              key={template.id}
              variant="outline"
              render={
                <button
                  type="button"
                  disabled={busy}
                  data-template-card={template.id}
                  onClick={() => onPickTemplate(template.id)}
                />
              }
            >
              <ItemMedia>
                <TemplatePreview
                  html={template.previewHtml}
                  title={template.title}
                  width={template.width}
                  height={template.height}
                  className="h-9 w-12 shrink-0 rounded-control border border-line bg-surface-sunken"
                />
              </ItemMedia>
              <ItemContent>
                <ItemTitle className="truncate">{template.title}</ItemTitle>
                {subtitleFor(template) ? (
                  <ItemDescription className="truncate">
                    {subtitleFor(template)}
                  </ItemDescription>
                ) : null}
              </ItemContent>
            </Item>
          ))}
      {hasMore ? (
        <Button
          variant="ghost"
          color="gray"
          size="sm"
          onClick={() => setExpanded((open) => !open)}
          disabled={busy}
          aria-expanded={expanded}
        >
          {t("templatesPage.title")}
          {expanded ? <IconChevronUp /> : <IconChevronDown />}
        </Button>
      ) : null}
    </div>
  );
}
