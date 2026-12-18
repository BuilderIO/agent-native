import { useT } from "@agent-native/core/client/i18n";

import { Button } from "../website-redesign/ds/button";
import type { AppGroupId } from "./store-content";
import type { ModAppId } from "./store-mods-data";

type Destination =
  | { type: "app" | "mod"; id: string }
  | { type: "discover" }
  | { type: "apps"; category: AppGroupId | undefined; query: string }
  | { type: "mods"; app: ModAppId | undefined; query: string };

// Keep the Desktop protocol navigation-only. Reconstruct from the resolved
// catalog selection so unrelated website parameters never reach the OS.
function storeLink(target: Destination) {
  const root = "agentnative-app://store/";
  // These native editors have Store listings but no direct Desktop protocol slug.
  if (
    target.type === "app" &&
    [
      "compositor",
      "codeedit",
      "lapce",
      "rustyfiles",
      "musescore",
      "helio",
      "audacity",
    ].includes(target.id)
  ) {
    return root + "?tab=apps&q=" + encodeURIComponent(target.id);
  }
  if ("id" in target)
    return root + target.type + "/" + encodeURIComponent(target.id);
  if (target.type === "discover") return root;
  const params = new URLSearchParams({ tab: target.type });
  if (target.type === "apps" && target.category)
    params.set("category", target.category);
  if (target.type === "mods" && target.app) params.set("app", target.app);
  const query = target.query.trim();
  if (query && query.length <= 256 && !/\p{Cc}/u.test(query))
    params.set("q", query);
  // Desktop measures the full protocol URL after percent encoding.
  const link = root + "?" + params;
  if (link.length <= 2048) return link;
  params.delete("q");
  return root + "?" + params;
}

export function OpenInApp(target: Destination) {
  const t = useT();
  const detail = target.type === "app";
  return (
    <Button
      variant={detail ? "cta" : "secondary"}
      href={storeLink(target)}
      className={
        detail ? "max-w-full whitespace-normal! text-center" : undefined
      }
    >
      {detail ? t("store.openInAgentNative") : t("store.openInApp")}
    </Button>
  );
}
