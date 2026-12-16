import { getSampleThread } from "../../server/lib/inbox-fixtures.js";
import { throwInboundNotFound } from "../components/mail/mail-workspace-route";
import { redirectEmbeddedMailCard } from "../lib/mail-card-route";

function routeLoader({ request }: { request: Request }) {
  const url = new URL(request.url);
  const coldDocument = !url.pathname.endsWith(".data");
  const card = redirectEmbeddedMailCard(request);
  if (card) return card;
  const threadId =
    url.searchParams.get("thread") ?? url.searchParams.get("threadId");
  if (
    coldDocument &&
    url.searchParams.get("sample") === "1" &&
    !url.searchParams.get("account")?.trim() &&
    threadId &&
    !getSampleThread(threadId)
  ) {
    throwInboundNotFound();
  }
  return null;
}

export const loader = routeLoader;
export const clientLoader = routeLoader;

export function meta() {
  return [{ title: "Mail" }];
}

export default function HomePage() {
  return null;
}
