import { CodeIcon } from "@radix-ui/react-icons";
import { lazy, Suspense, useMemo, type ComponentProps } from "react";

import { cn } from "@/lib/utils";

import { NativePreviewErrorBoundary } from "./NativePreviewErrorBoundary";

const DesignThumbnailContent = lazy(() =>
  import("./DesignThumbnailContent").then((module) => ({
    default: module.DesignThumbnailContent,
  })),
);

export function DesignThumbnail(
  props: ComponentProps<typeof DesignThumbnailContent>,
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
              "relative flex aspect-video items-center justify-center overflow-hidden bg-surface-sunken",
              props.className,
            )}
          >
            <CodeIcon className="h-8 w-8 text-fg-subtle" />
          </div>
        }
      >
        <DesignThumbnailContent {...props} />
      </Suspense>
    </NativePreviewErrorBoundary>
  );
}
