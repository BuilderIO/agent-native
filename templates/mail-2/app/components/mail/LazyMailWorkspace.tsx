import { LazyChunkErrorBoundary } from "@agent-native/toolkit/app/shared/LazyChunkErrorBoundary";
import { LazyChunkRetryFallback } from "@agent-native/toolkit/app/shared/LazyChunkRetryFallback";
import { lazy, Suspense, useEffect, useState } from "react";

import { MailBootSkeleton } from "./MailBootSkeleton";
import type { MailWorkspace as MailWorkspaceComponent } from "./MailWorkspace";

let loadedMailWorkspace: typeof MailWorkspaceComponent | undefined;
let loadingMailWorkspace: Promise<typeof MailWorkspaceComponent> | undefined;

export function preloadMailWorkspace() {
  loadingMailWorkspace ??= import("./MailWorkspace").then(
    (module) => {
      loadedMailWorkspace = module.MailWorkspace;
      return module.MailWorkspace;
    },
    (error) => {
      loadingMailWorkspace = undefined;
      throw error;
    },
  );
  return loadingMailWorkspace;
}

const LazyLoadedMailWorkspace = lazy(() =>
  preloadMailWorkspace().then((Workspace) => ({ default: Workspace })),
);

const LazyMailOnboardingProvider = lazy(() =>
  import("../onboarding/MailOnboarding").then((module) => ({
    default: module.MailOnboardingProvider,
  })),
);

export function LazyMailWorkspace({
  showFirstRun = false,
}: {
  showFirstRun?: boolean;
}) {
  const [Workspace, setWorkspace] = useState<
    typeof MailWorkspaceComponent | typeof LazyLoadedMailWorkspace | undefined
  >(() => (typeof window === "undefined" ? undefined : loadedMailWorkspace));
  const [wrapOnboarding] = useState(showFirstRun);
  useEffect(() => {
    if (loadedMailWorkspace) {
      setWorkspace(() => loadedMailWorkspace);
      return;
    }
    void preloadMailWorkspace().then(
      (workspace) => setWorkspace(() => workspace),
      () => setWorkspace(() => LazyLoadedMailWorkspace),
    );
  }, []);
  const content = Workspace ? (
    <LazyChunkErrorBoundary fallback={<LazyChunkRetryFallback />}>
      <Suspense fallback={<MailBootSkeleton />}>
        <Workspace showFirstRun={showFirstRun} />
      </Suspense>
    </LazyChunkErrorBoundary>
  ) : (
    <MailBootSkeleton />
  );
  if (!wrapOnboarding) return content;
  return (
    <Suspense fallback={<MailBootSkeleton />}>
      <LazyMailOnboardingProvider>{content}</LazyMailOnboardingProvider>
    </Suspense>
  );
}
