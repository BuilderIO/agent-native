import { Card, CardContent, CardFooter } from "@agent-native/toolkit/ui/card";
import { Skeleton } from "@agent-native/toolkit/ui/skeleton";
import type { ReactNode, RefObject } from "react";

import { AgentNativeIcon } from "../shared/AgentNativeIcon.js";

/** Shown while the session and the review load: the same frame and card. */
export function McpApprovalReviewSkeleton({ appName }: { appName: string }) {
  return (
    <ReviewFrame appName={appName}>
      <ReviewSkeleton />
    </ReviewFrame>
  );
}

export function ReviewFrame({
  appName,
  mainRef,
  children,
}: {
  appName: string;
  mainRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center bg-muted/40 px-4 py-10 sm:justify-center">
      <div className="mb-6 flex items-center gap-1.5 text-sm font-semibold">
        <AgentNativeIcon
          aria-hidden="true"
          className="h-3.5 w-6 text-primary"
        />
        {appName}
      </div>
      <main
        ref={mainRef}
        tabIndex={-1}
        className="w-full max-w-lg outline-none"
      >
        <Card className="border border-border">{children}</Card>
      </main>
    </div>
  );
}

export function ReviewSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="flex flex-col gap-2 p-6">
        <Skeleton className="h-6 w-4/5" />
        <Skeleton className="h-6 w-1/2" />
      </div>
      <CardContent className="flex flex-col gap-5">
        <Skeleton className="h-24 w-full rounded-lg" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      </CardContent>
      <CardFooter className="justify-end gap-2">
        <Skeleton className="h-9 w-16" />
        <Skeleton className="h-9 w-24" />
      </CardFooter>
    </div>
  );
}
