import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

import { ThreadSummaryContent } from "./ThreadSummaryContent";

/**
 * Renders the real, already-safe summary surface into a detached DOM node and
 * returns its markup.
 *
 * This runs only on demand from the copy path. The renderer replaces images with text and keeps unsafe links inert. The
 * container stays detached from the document, and its React root is always
 * unmounted, including when
 * the render throws. No React DOM server renderer is used.
 */
export function renderThreadSummaryHtml(summary: string): string {
  const container = document.createElement("div");
  let renderFailed = false;
  const recordFailure = () => {
    renderFailed = true;
  };
  const root = createRoot(container, {
    onCaughtError: recordFailure,
    onUncaughtError: recordFailure,
    onRecoverableError: recordFailure,
  });
  try {
    flushSync(() => {
      root.render(<ThreadSummaryContent summary={summary} />);
    });
    if (renderFailed) throw new Error("Unable to format summary.");
    return container.innerHTML;
  } finally {
    root.unmount();
  }
}
