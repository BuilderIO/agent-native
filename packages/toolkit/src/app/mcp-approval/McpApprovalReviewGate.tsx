import { readMcpApprovalId } from "@agent-native/core/shared/mcp-approval-review";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";

import { McpApprovalReviewSkeleton } from "./McpApprovalReviewSkeleton.js";

const McpApprovalReviewPage = lazy(() =>
  import("./McpApprovalReview.js").then(({ McpApprovalReviewPage }) => ({
    default: McpApprovalReviewPage,
  })),
);

function isTopLevelWindow(): boolean {
  return window.top === window.self;
}

function readApprovalIdFromLocation(): string | undefined {
  return isTopLevelWindow()
    ? readMcpApprovalId(window.location.hash)
    : undefined;
}

export interface McpApprovalReviewGateProps {
  appName: string;
  /** Wraps the review, e.g. in the app's session gate and theme sync. */
  wrap: (review: ReactNode) => ReactNode;
  children: ReactNode;
}

/**
 * Shows the review for the grant the URL fragment names in place of the app,
 * and the app once the reader leaves it. Client only: it reads the window
 * while rendering.
 */
export function McpApprovalReviewGate({
  appName,
  wrap,
  children,
}: McpApprovalReviewGateProps) {
  const [id, setId] = useState(readApprovalIdFromLocation);

  useEffect(() => {
    const onHashChange = () => setId(readApprovalIdFromLocation());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  if (!id) return <>{children}</>;
  const openApp = () => {
    const { pathname, search } = window.location;
    window.history.replaceState(window.history.state, "", pathname + search);
    setId(undefined);
  };
  return wrap(
    <Suspense fallback={<McpApprovalReviewSkeleton appName={appName} />}>
      <McpApprovalReviewPage
        key={id}
        id={id}
        appName={appName}
        onOpenApp={openApp}
      />
    </Suspense>,
  );
}
