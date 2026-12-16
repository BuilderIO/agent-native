import { SSR_QUERY_CACHE_KEY_HEADER } from "@agent-native/core/shared";
import { redirect } from "react-router";

export function redirectEmbeddedMailCard(request: Request) {
  const { searchParams } = new URL(request.url);
  if (searchParams.get("embedded") !== "1") return null;
  const draftId = searchParams.get("draftId") ?? searchParams.get("draft");
  const replyTo = searchParams.get("replyTo");
  const composeMode =
    searchParams.get("composeMode") ?? (replyTo ? "reply" : null);
  const compose = searchParams.get("compose") === "1" || draftId || composeMode;
  if (!compose && searchParams.get("inlineCard") !== "1") return null;
  if (!compose && (searchParams.get("cv") || searchParams.get("thread"))) {
    return null;
  }

  if (draftId) {
    searchParams.set("draftId", draftId);
    searchParams.delete("draft");
  }
  if (replyTo) {
    searchParams.set("thread", replyTo);
    searchParams.delete("replyTo");
  }
  if (composeMode && !draftId) {
    searchParams.set("composeMode", composeMode);
    searchParams.delete("compose");
  }
  const kind = compose ? "compose" : "digest";
  return redirect(`/card/${kind}?${searchParams}`, {
    headers: { [SSR_QUERY_CACHE_KEY_HEADER]: "query" },
  });
}
