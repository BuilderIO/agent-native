import { SSR_QUERY_CACHE_KEY_HEADER } from "@agent-native/core/shared";
import { redirect } from "react-router";

export function inlineCardRedirect(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("inlineCard") !== "1") return null;
  const pathDate = url.pathname.match(
    /^\/(?:day|week)\/(\d{4})\/(\d{1,2})\/(\d{1,2})$/,
  );
  if (pathDate && !url.searchParams.has("date")) {
    const [, year, month, day] = pathDate;
    url.searchParams.set(
      "date",
      `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    );
  }
  return redirect(`/card/day${url.search}`, {
    headers: { [SSR_QUERY_CACHE_KEY_HEADER]: "query" },
  });
}
