import { useActionQuery } from "@agent-native/core/client/hooks";
import { useT } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { DesignFileSection } from "@agent-native/toolkit/ui/base-ui/design-file-panel";
import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import { Component1Icon } from "@radix-ui/react-icons";
import { useState } from "react";

import { QueryErrorState } from "@/components/QueryErrorState";

export function ComponentsPanel({
  designId,
  selectedIds,
  onSelectComponent,
}: {
  designId: string;
  selectedIds: readonly string[];
  onSelectComponent: (target: { fileId: string; nodeId: string }) => void;
}) {
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  const query = useActionQuery(
    "list-design-components",
    { designId },
    { enabled: expanded },
  );
  const components = query.data?.components ?? [];

  return (
    <DesignFileSection
      label={t("layersPanel.components")}
      expanded={expanded}
      onExpandedChange={setExpanded}
    >
      {query.isError ? (
        <div className="p-2">
          <QueryErrorState
            onRetry={() => void query.refetch()}
            retrying={query.isFetching}
          />
        </div>
      ) : query.isLoading ? (
        <div className="space-y-1 px-1 py-1" aria-hidden="true">
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      ) : components.length ? (
        <nav
          aria-label={t("layersPanel.components")}
          className="design-file-panel-pages max-h-48 overflow-y-auto"
        >
          {components.map((component) => (
            <Button
              key={component.name}
              type="button"
              variant="ghost"
              color="gray"
              className="design-file-panel-page"
              aria-current={
                selectedIds.includes(component.sampleLayerId)
                  ? "true"
                  : undefined
              }
              onClick={() =>
                onSelectComponent({
                  fileId: component.sampleFileId,
                  nodeId: component.sampleNodeId,
                })
              }
            >
              <span className="design-file-panel-page-icon" aria-hidden="true">
                <Component1Icon />
              </span>
              {component.name}
            </Button>
          ))}
        </nav>
      ) : (
        <p className="type-body-small px-3 py-2 text-fg-muted">
          {t("layersPanel.noComponents")}
        </p>
      )}
    </DesignFileSection>
  );
}
