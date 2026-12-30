import { configureClientRouterBasename } from "@agent-native/core/client/api-path";
import { installRouteChunkRecovery } from "@agent-native/core/client/route-chunk-recovery";
import { hydrateRoot } from "react-dom/client";
import { HydratedRouter } from "react-router/dom";

import { preloadDocBlocksContent } from "./components/doc-block-renderer";
import { installAppLinkAttribution } from "./components/marketing-attribution";
import { loadGuides } from "./components/store-site/guides/load";

installRouteChunkRecovery();
// The server inserts this script ahead of the React tree. Once it has run,
// remove its tag so hydration matches the locale and JSON-LD scripts in order.
document.head
  .querySelector("script[data-agent-native-chunk-recovery-bootstrap]")
  ?.remove();
// Before hydration, so an app link followed while the page loads still
// carries the visitor's source.
installAppLinkAttribution();

configureClientRouterBasename();

async function hydrate() {
  if (document.documentElement.dataset.docBlocks === "true") {
    try {
      await preloadDocBlocksContent();
    } catch (error) {
      console.error("Docs visual block renderer failed to preload", error);
    }
  }

  try {
    // The server's HTML stays up until the page's own guides arrive.
    await loadGuides(window.location.pathname);
  } catch (error) {
    // Hydrating without them would replace a readable page with an error.
    console.error("This page's guide failed to load", error);
    return;
  }

  hydrateRoot(document, <HydratedRouter />);
}

void hydrate();
