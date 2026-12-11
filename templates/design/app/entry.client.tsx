import { captureException } from "@agent-native/core/client/analytics";
import { configureClientRouterBasename } from "@agent-native/core/client/api-path";
import { installRouteChunkRecovery } from "@agent-native/core/client/route-chunk-recovery";
import { hydrateRoot } from "react-dom/client";
import { HydratedRouter } from "react-router/dom";

import { warmDesignOpenFromLocation } from "./lib/design-open-prefetch";

installRouteChunkRecovery();

configureClientRouterBasename();

warmDesignOpenFromLocation();
if (window.location.pathname.includes("/design/")) {
  void import("./components/design/design-canvas/canvas-image-sources").then(
    (module) => module.primeCanvasImageToken(),
  );
}

hydrateRoot(document, <HydratedRouter />, {
  onRecoverableError(error, info) {
    captureException(error, {
      tags: {
        source: "react-recoverable-error",
        kind: "hydration",
      },
      extra: {
        componentStack: info.componentStack?.slice(0, 2_000),
      },
    });
  },
});
