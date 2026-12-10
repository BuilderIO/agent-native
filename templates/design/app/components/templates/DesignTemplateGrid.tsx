import { Callout, CalloutText } from "@agent-native/toolkit/ui/base-ui/callout";
import {
  ImageCard,
  ImageCardActions,
  ImageCardBody,
  ImageCardMedia,
  ImageCardTarget,
} from "@agent-native/toolkit/ui/base-ui/image-card";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";
import { Text } from "@agent-native/toolkit/ui/base-ui/text";
import { useId, type ReactNode } from "react";

import type { DesignLibraryTemplate } from "./DesignTemplateLibrary";
import { TemplatePreview } from "./TemplatePreview";

const GRID_CLASS =
  "grid gap-x-4 gap-y-5 [grid-template-columns:repeat(auto-fill,minmax(min(100%,20rem),1fr))]";

export const TEMPLATE_GRID_SKELETON_COUNT = 8;

export function DesignTemplateGrid({
  templates,
  loading,
  pendingId,
  pendingLabel,
  disabled,
  selectedId,
  loadingLabel,
  emptyLabel,
  onSelect,
  renderActions,
}: {
  templates: readonly DesignLibraryTemplate[];
  loading: boolean;
  pendingId: string | null;
  pendingLabel: string;
  disabled: boolean;
  selectedId?: string;
  loadingLabel: string;
  emptyLabel: string;
  onSelect: (template: DesignLibraryTemplate, element: HTMLElement) => void;
  renderActions?: (template: DesignLibraryTemplate) => ReactNode;
}) {
  if (templates.length === 0) {
    return loading ? (
      <div
        className={GRID_CLASS}
        role="status"
        aria-label={loadingLabel}
        aria-busy="true"
      >
        {Array.from({ length: TEMPLATE_GRID_SKELETON_COUNT }, (_, index) => (
          <ImageCard key={index}>
            <ImageCardMedia>
              <Skeleton />
            </ImageCardMedia>
            <ImageCardBody>
              <div className="w-3/5">
                <Skeleton />
              </div>
              <div className="w-4/5">
                <Skeleton />
              </div>
            </ImageCardBody>
          </ImageCard>
        ))}
      </div>
    ) : (
      <Callout color="gray" role="status">
        <CalloutText>{emptyLabel}</CalloutText>
      </Callout>
    );
  }
  return (
    <ul className={GRID_CLASS} aria-busy={loading || undefined}>
      {templates.map((template) => (
        <DesignTemplateCard
          key={template.id}
          template={template}
          pending={template.id === pendingId}
          pendingLabel={pendingLabel}
          disabled={disabled}
          previewOpen={template.id === selectedId}
          onSelect={onSelect}
          actions={renderActions?.(template)}
        />
      ))}
    </ul>
  );
}

function DesignTemplateCard({
  template,
  pending,
  pendingLabel,
  disabled,
  previewOpen,
  onSelect,
  actions,
}: {
  template: DesignLibraryTemplate;
  pending: boolean;
  pendingLabel: string;
  disabled: boolean;
  previewOpen: boolean;
  onSelect: (template: DesignLibraryTemplate, element: HTMLElement) => void;
  actions?: ReactNode;
}) {
  const titleId = useId();
  const descriptionId = useId();
  return (
    <ImageCard
      render={<li aria-busy={pending || undefined} />}
      className="relative min-w-0"
      data-size="lg"
    >
      <ImageCardMedia className="relative">
        <TemplatePreview
          html={template.previewHtml}
          title={template.title}
          width={template.width}
          height={template.height}
          fit="cover"
          className="absolute inset-0 h-full w-full"
        />
      </ImageCardMedia>
      <ImageCardBody>
        <ImageCardTarget
          aria-labelledby={titleId}
          aria-describedby={template.description ? descriptionId : undefined}
          aria-haspopup="dialog"
          aria-expanded={previewOpen}
          aria-disabled={disabled || undefined}
          onClick={(event) => {
            if (!disabled) onSelect(template, event.currentTarget);
          }}
        >
          <Text as="span" id={titleId} textStyle="label-strong" truncate>
            {template.title}
          </Text>
        </ImageCardTarget>
        {template.description ? (
          <Text
            as="p"
            id={descriptionId}
            textStyle="caption"
            truncate
            className="text-fg-muted"
          >
            {template.description}
          </Text>
        ) : null}
        {actions ? <ImageCardActions>{actions}</ImageCardActions> : null}
      </ImageCardBody>
      {pending ? (
        <div
          role="status"
          className="absolute inset-0 z-20 flex items-center justify-center gap-2 bg-surface-overlay"
        >
          <Spinner />
          <Text as="span" textStyle="label">
            {pendingLabel}
          </Text>
        </div>
      ) : null}
    </ImageCard>
  );
}
