import { storeApps } from "./store-content";
import { hasPublicModPage } from "./store-mod-details";
import { mods } from "./store-mods-data";

export type StoreTarget = { type: "app" | "mod"; id: string };

// Only the public catalog can supply a destination. The fragment survives a
// reload or a copied link without putting the selection in HTTP requests.
export function storeDestination({ type, id }: StoreTarget) {
  const mod =
    type === "mod" ? mods.find((entry) => entry.id === id) : undefined;
  if (type === "mod" && !mod) return;
  const app = storeApps.find((entry) => entry.id === (mod?.app ?? id));
  if (!app) return;
  const directMod = mod && !("openApp" in mod);
  // Desktop can only search for these native editors.
  const search =
    !directMod &&
    ["compositor", "codeedit", "lapce", "rustyfiles", "helio"].includes(app.id);
  const route = search
    ? "?tab=apps&q=" + app.id
    : directMod
      ? "mod/" + mod.id
      : "app/" + app.id;
  return {
    app,
    mod,
    directMod,
    search,
    hash: "#store=" + (mod ? "mod/" + mod.id : "app/" + app.id),
    desktop: "agentnative-app://store/" + route,
  };
}

export function readStoreDestination(hash: string) {
  const match = /^#store=(app|mod)\/([a-z0-9-]+)$/.exec(hash);
  if (match)
    return storeDestination({
      type: match[1] === "mod" ? "mod" : "app",
      id: match[2],
    });
}

// Global Download links follow the same selection as the visible listing.
export function listingDestination(pathname: string, params: URLSearchParams) {
  const path = pathname.replace(/^\/[a-z]{2}-[a-z]{2}\//i, "/");
  const detail = /^\/apps\/(store|mods)\/([a-z0-9-]+)\/?$/.exec(path);
  if (detail) {
    const result = storeDestination({
      type: detail[1] === "mods" ? "mod" : "app",
      id: detail[2],
    });
    if (!result?.mod || hasPublicModPage(result.mod)) return result;
  }
  if (
    /^\/apps\/mods\/?$/.test(path) ||
    (/^\/apps\/?$/.test(path) && params.get("tab") === "mods")
  ) {
    return storeDestination({ type: "mod", id: params.get("mod") ?? "" });
  }
}
