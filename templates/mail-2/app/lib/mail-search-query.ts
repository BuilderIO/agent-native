// Legacy search links carried the query in `?q=`, which is stripped before
// hydration so the text never lingers in the address bar or a shared URL. A
// committed search now lives in the canonical `/search/<encoded query>` path
// (`mailSearchHref`), which is intentionally addressable; this sanitizer still
// removes only the legacy parameter.
import { stripMailSearchQueryFromPath } from "../../shared/mail-search-query";

export { stripMailSearchQueryFromPath } from "../../shared/mail-search-query";

export function sanitizeMailSearchQueryFromUrl(): void {
  if (typeof window === "undefined") return;

  const url = new URL(window.location.href);
  if (!url.searchParams.has("q")) return;

  window.history.replaceState(
    window.history.state,
    "",
    stripMailSearchQueryFromPath(`${url.pathname}${url.search}${url.hash}`),
  );
}
