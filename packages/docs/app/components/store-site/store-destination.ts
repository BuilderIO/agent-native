import { isReleased, storeApps } from "./store-content";
import { hasPublicModPage } from "./store-mod-details";
import { needsTerminal } from "./store-mod-hosts";
import { isReleasedMod, mods } from "./store-mods-data";

export type StoreTarget = { type: "app" | "mod"; id: string };

// Remove these app-link workarounds when the fixed Desktop release is public.
// Keep the existing Find labels for native editors and Open for other apps.
const appSearch = new Map([
  ["codeedit", "find"],
  ["compositor", "find"],
  ["helio", "find"],
  ["lapce", "find"],
  ["rustyfiles", "find"],
  ["drawio", "open"],
  ["handy", "open"],
  ["hex", "open"],
  ["meetily", "open"],
  ["openwhispr", "open"],
]);

// Only the public catalog can supply a destination. The fragment survives a
// reload or a copied link without putting the selection in HTTP requests.
export function storeDestination({ type, id }: StoreTarget) {
  const mod =
    type === "mod" ? mods.find((entry) => entry.id === id) : undefined;
  if (type === "mod" && !(mod && isReleasedMod(mod) && !needsTerminal(mod)))
    return;
  const app = storeApps.find((entry) => entry.id === (mod?.app ?? id));
  if (!app || !isReleased(app.id)) return;
  const directMod = mod && !("openApp" in mod);
  const fallback = appSearch.get(app.id);
  const search = !directMod && fallback === "find";
  const route =
    fallback && (!mod || search)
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

export function storeDownloadHash(target: StoreTarget) {
  const destination = storeDestination(target);
  if (!destination)
    throw new Error(`Unknown Store ${target.type}: ${target.id}`);
  return destination.hash;
}

export function readStoreDestination(hash: string) {
  const match = /^#store=(app|mod)\/([a-z0-9-]+)$/.exec(hash);
  const id = match?.at(2);
  if (id)
    return storeDestination({ type: match?.[1] === "mod" ? "mod" : "app", id });
}

// Global Download links follow the same selection as the visible listing.
export function listingDestination(pathname: string, params: URLSearchParams) {
  const path = pathname.replace(/^\/[a-z]{2}-[a-z]{2}\//i, "/");
  const detail = /^\/apps\/(store|mods)\/([a-z0-9-]+)\/?$/.exec(path);
  const id = detail?.at(2);
  if (id) {
    const result = storeDestination({
      type: detail?.[1] === "mods" ? "mod" : "app",
      id,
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
