import { Skeleton } from "@agent-native/toolkit/ui/base-ui/skeleton";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";

import { cn } from "@/lib/utils";

function Ghost({ className }: { className: string }) {
  return (
    <div className={cn("flex", className)}>
      <Skeleton />
    </div>
  );
}

export function DesignEditorSkeleton({
  embedded = false,
  pendingGeneration = false,
}: {
  embedded?: boolean;
  pendingGeneration?: boolean;
}) {
  if (pendingGeneration) {
    return (
      <div className="flex h-full overflow-hidden bg-surface-canvas">
        {!embedded && (
          <aside className="hidden w-[320px] min-w-0 shrink-0 flex-col border-e border-line-subtle bg-surface-nav md:flex">
            <div className="flex h-[var(--design-column-head-height)] shrink-0 items-center gap-2 px-4">
              <Ghost className="size-5" />
              <Ghost className="h-4 w-28" />
            </div>
            <div className="flex h-[var(--design-row-height)] shrink-0 items-center px-4">
              <Ghost className="h-6 w-full" />
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
              <Ghost className="h-16 w-full" />
              <Ghost className="h-24 w-5/6" />
              <div className="mt-auto flex flex-col gap-2">
                <Ghost className="h-9 w-full" />
                <Ghost className="h-9 w-3/4" />
              </div>
            </div>
          </aside>
        )}

        <main className="relative min-w-0 flex-1 overflow-hidden bg-surface-canvas">
          <div className="flex h-full min-h-0 items-center justify-center px-8 py-10">
            <div className="flex w-full max-w-md flex-col items-center text-center">
              <div className="mb-4 flex size-12 items-center justify-center rounded-control border border-line-subtle bg-surface-app">
                <Spinner />
              </div>
              <Ghost className="h-4 w-32" />
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex h-full overflow-hidden bg-surface-app">
      {!embedded && (
        <aside className="hidden w-[320px] shrink-0 flex-col border-e border-line-subtle bg-surface-nav md:flex">
          <div className="flex h-[var(--design-column-head-height)] shrink-0 items-center gap-2 px-4">
            <Ghost className="size-5" />
            <Ghost className="h-4 w-28" />
          </div>
          <div className="flex h-[var(--design-row-height)] shrink-0 items-center px-4">
            <Ghost className="h-6 w-full" />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
            <Ghost className="h-4 w-full" />
            <Ghost className="h-24 w-full" />
            <Ghost className="h-36 w-4/5" />
          </div>
        </aside>
      )}

      <main className="relative min-w-0 flex-1 overflow-hidden bg-surface-canvas">
        <div className="flex h-full items-center justify-center px-10 pb-28 pt-10">
          <Ghost className="h-72 w-full max-w-[520px]" />
        </div>

        {!embedded && (
          <Ghost className="absolute bottom-4 left-1/2 z-[70] hidden h-11 w-64 -translate-x-1/2 md:flex" />
        )}
      </main>

      {!embedded && (
        <aside className="hidden w-[280px] shrink-0 flex-col border-s border-line-subtle bg-surface-nav md:flex">
          <div className="flex h-[var(--design-column-head-height)] shrink-0 items-center justify-end px-4">
            <Ghost className="h-6 w-40" />
          </div>
          <div className="flex flex-col gap-4 p-4">
            <Ghost className="h-6 w-24" />
            <Ghost className="h-36 w-full" />
          </div>
        </aside>
      )}
    </div>
  );
}
