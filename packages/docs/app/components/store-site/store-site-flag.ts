import { useLocale } from "@agent-native/core/client/i18n";
import { useEffect, useState } from "react";
import { data, useLocation, useNavigate } from "react-router";

import { useShellSettled } from "../../shell-ready";
import { sitePathForLocale } from "../docs-locale";
import {
  listingDestination,
  readStoreDestination,
  type storeDestination,
} from "./store-destination";

// Render the Store on first load in every build. Only an explicit rollback opts out.
export const STORE_SITE_ENABLED = import.meta.env.VITE_STORE_SITE !== "false";

// The prerendered header is visible before React Router handles clicks.
// Forward this visit's opt-in on native navigation until the shell takes over.
export const STORE_PREVIEW_INIT_SCRIPT = String.raw`(() => {
  if (new URLSearchParams(location.search).get("preview") !== "store") return;
  function preserve(event) {
    const link = event.target.closest?.("a[href]");
    if (!link || event.defaultPrevented || link.hasAttribute("download")) return;
    const url = new URL(link.getAttribute("href"), document.baseURI);
    if (url.origin !== location.origin || url.searchParams.has("preview")) return;
    if (!/^\/(?:[a-z]{2}-[a-z]{2}\/)?(?:(?:apps(?:\/(?:(?:store|mods)\/)?[a-z0-9-]+)?|docs|download|framework)\/?)?$/i.test(url.pathname)) return;
    url.searchParams.set("preview", "store");
    link.setAttribute("href", url.pathname + url.search + url.hash);
  }
  document.addEventListener("click", preserve);
  document.addEventListener("auxclick", preserve);
  document.addEventListener("store-router-ready", () => {
    document.removeEventListener("click", preserve);
    document.removeEventListener("auxclick", preserve);
  }, { once: true });
})();`;

export function isPreview(search: string) {
  return new URLSearchParams(search).get("preview") === "store";
}

// Read once per document. Client-side links can drop the query without
// changing the experience, and a fresh load never inherits a previous visit.
const previewDocument =
  typeof window !== "undefined" && isPreview(window.location.search);

export function useStorePath() {
  const { locale } = useLocale();
  const store = useStoreSite();
  return (path: string, query = "") => {
    const index = path.indexOf("#");
    const pathname = index < 0 ? path : path.slice(0, index);
    const hash = index < 0 ? "" : path.slice(index);
    const preview =
      store && !STORE_SITE_ENABLED ? (query ? "&" : "?") + "preview=store" : "";
    return sitePathForLocale(pathname, locale) + query + preview + hash;
  };
}

export function useMobileDevice() {
  const [mobile, setMobile] = useState<boolean>();
  useEffect(() => {
    setMobile(
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
        (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1),
    );
  }, []);
  return mobile;
}

export function useDesktopDownloadPath(
  target?: ReturnType<typeof storeDestination>,
  query = "",
) {
  const storePath = useStorePath();
  const { pathname, search, hash } = useLocation();
  const mounted = useShellSettled();
  const destination =
    target ??
    (/\/download\/?$/.test(pathname)
      ? readStoreDestination(mounted ? hash : "")
      : listingDestination(pathname, new URLSearchParams(search)));
  return storePath("/download", query) + (destination?.hash ?? "");
}

// A preview document keeps ?preview=store in the address bar, so reload, Back
// after a reload, and a link opened in a new tab stay in the Store.
export function useKeepStorePreview() {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (!previewDocument || STORE_SITE_ENABLED || isPreview(search)) return;
    const params = new URLSearchParams(search);
    params.set("preview", "store");
    void navigate(
      { pathname, search: "?" + params, hash },
      { replace: true, preventScrollReset: true },
    );
  }, [pathname, search, hash, navigate]);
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
