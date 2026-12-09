import { IconTemplate } from "@tabler/icons-react";
import { lazy, Suspense, useMemo, type ComponentProps } from "react";

import { cn } from "@/lib/utils";

import { NativePreviewErrorBoundary } from "../design/NativePreviewErrorBoundary";

const TemplatePreviewContent = lazy(() =>
  import("./TemplatePreviewContent").then((module) => ({
    default: module.TemplatePreviewContent,
  })),
);

export function TemplatePreview(
  props: ComponentProps<typeof TemplatePreviewContent>,
) {
  const documentKey = useMemo(
    () => JSON.stringify([props.designId, props.html]),
    [props.designId, props.html],
  );
  return (
    <NativePreviewErrorBoundary key={documentKey} className={props.className}>
      <Suspense
        fallback={
          <div
            className={cn(
              "flex aspect-video items-center justify-center bg-surface-sunken",
              props.className,
            )}
          >
            <IconTemplate className="text-fg-subtle" />
          </div>
        }
      >
        <TemplatePreviewContent {...props} />
      </Suspense>
    </NativePreviewErrorBoundary>
  );
}
