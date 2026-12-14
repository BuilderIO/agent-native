import { data } from "react-router";

import { useShellSettled } from "../../shell-ready";

export const STORE_SITE_ENABLED = import.meta.env.VITE_STORE_SITE === "true";

function isPreview(search: string) {
  return new URLSearchParams(search).get("preview") === "store";
}

// Read once per document. Client-side links can drop the query without
// changing the experience, and a fresh load never inherits a previous visit.
const previewDocument =
  typeof window !== "undefined" && isPreview(window.location.search);

// Detail pages are gated on a fresh request too (including open in new tab).
export function storeDetailPath(path: string) {
  return previewDocument && !STORE_SITE_ENABLED
    ? path + "?preview=store"
    : path;
}

export function useStoreSite() {
  // Match prerendered HTML until the router has hydrated.
  const mounted = useShellSettled();
  return STORE_SITE_ENABLED || (mounted && previewDocument);
}

export function storeRequestEnabled(request: Request) {
  return (
    STORE_SITE_ENABLED ||
    previewDocument ||
    isPreview(new URL(request.url).search)
  );
}

export function storePageLoader({ request }: { request: Request }) {
  return storeRequestEnabled(request) ? true : data(false, { status: 404 });
}
