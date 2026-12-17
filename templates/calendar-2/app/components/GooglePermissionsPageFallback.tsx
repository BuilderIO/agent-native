import { Skeleton } from "@/components/ui/skeleton";

export function GooglePermissionsPageFallback() {
  return (
    <main className="google-permissions-page" aria-busy="true">
      <section className="google-permissions-panel" aria-hidden="true">
        <div className="flex min-h-[580px] flex-1 flex-col gap-6 p-8">
          <div className="flex flex-col gap-3">
            <Skeleton className="h-7 w-72 max-w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-3/4" />
          </div>
          <div className="flex flex-1 flex-col justify-center gap-4">
            {Array.from({ length: 5 }, (_, index) => (
              <div className="flex items-center gap-3" key={index}>
                <Skeleton className="h-3 flex-1" />
                <Skeleton className="size-5 rounded-full" />
              </div>
            ))}
          </div>
          <Skeleton className="h-12 w-full rounded-full" />
        </div>
      </section>
    </main>
  );
}
