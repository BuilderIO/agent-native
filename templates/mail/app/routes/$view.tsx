import { filteredPathForView, isKnownMailView } from "@shared/mail-routes";
import { data, Navigate, useLocation, useParams } from "react-router";

import messages from "@/i18n/en-US";
import { InboxPage } from "@/pages/InboxPage";
import { NotFound } from "@/pages/NotFound";

export { isKnownMailView };

const SEO_TITLE =
  "Mail - Open Source AI email client and Superhuman alternative";
const SEO_DESCRIPTION =
  "Open Source AI email client for Gmail triage, drafting, organization, follow-ups, and inbox workflows built around shared actions.";

export function loader({ params }: { params: { view?: string } }) {
  if (!isKnownMailView(params.view)) {
    return data(null, { status: 404 });
  }
  return null;
}

export function clientLoader({ params }: { params: { view?: string } }) {
  if (!isKnownMailView(params.view)) {
    return data(null, { status: 404 });
  }
  return null;
}

export function meta({ params }: { params: { view?: string } }) {
  if (!isKnownMailView(params.view)) {
    return [{ title: messages.mail.routeTitles.notFound }];
  }
  return [
    { title: SEO_TITLE },
    { name: "description", content: SEO_DESCRIPTION },
    { property: "og:title", content: SEO_TITLE },
    { property: "og:description", content: SEO_DESCRIPTION },
    { name: "twitter:card", content: "summary" },
    { name: "twitter:title", content: SEO_TITLE },
    { name: "twitter:description", content: SEO_DESCRIPTION },
  ];
}

export default function ViewRoute() {
  const { view, threadId } = useParams<{ view: string; threadId: string }>();
  const location = useLocation();
  if (view === "scheduled") {
    return <Navigate to={`/drafts${location.search}`} replace />;
  }
  const filteredPath = filteredPathForView(view, location.search, threadId);
  if (filteredPath) return <Navigate to={filteredPath} replace />;
  if (!isKnownMailView(view)) {
    return <NotFound />;
  }
  return <InboxPage />;
}
