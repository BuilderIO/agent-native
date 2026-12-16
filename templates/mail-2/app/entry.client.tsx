import { configureClientRouterBasename } from "@agent-native/core/client/api-path";
import { installRouteChunkRecovery } from "@agent-native/core/client/route-chunk-recovery";
import { hydrateRoot } from "react-dom/client";
import { HydratedRouter } from "react-router/dom";

import { sanitizeMailSearchQueryFromUrl } from "./lib/mail-search-query";
import { installAskAiDockWarmup } from "./lib/warm-ask-ai-dock";

installRouteChunkRecovery();

sanitizeMailSearchQueryFromUrl();
configureClientRouterBasename();

hydrateRoot(document, <HydratedRouter />);

// Warm the user-triggered Ask AI dock so its large lazy chat graph is not on
// the first open's critical path.
installAskAiDockWarmup(() => import("./components/mail/AskAiDock"));
