import type { HeadersArgs, MetaFunction } from "react-router";
import { useParams } from "react-router";

import { ContentErrorBoundaryBody } from "@/components/ContentErrorBoundary";
import { FormLinkPage } from "@/components/form-link/FormLinkPage";
import { messagesByLocale } from "@/i18n-data";

export const FORM_LINK_ROBOTS = "noindex, nofollow";
export const FORM_LINK_REFERRER_POLICY = "no-referrer";

export function headers({ loaderHeaders, errorHeaders }: HeadersArgs) {
  const answer = new Headers(errorHeaders ?? loaderHeaders);
  answer.set("X-Robots-Tag", FORM_LINK_ROBOTS);
  answer.set("Referrer-Policy", FORM_LINK_REFERRER_POLICY);
  return answer;
}

export const meta: MetaFunction = () => [
  { title: messagesByLocale["en-US"].root.metaTitle },
  { name: "robots", content: FORM_LINK_ROBOTS },
  { name: "referrer", content: FORM_LINK_REFERRER_POLICY },
];

export function ErrorBoundary() {
  return <ContentErrorBoundaryBody />;
}

export default function FormLinkRoute() {
  const { token } = useParams<{ token: string }>();
  return <FormLinkPage key={token} token={token ?? ""} />;
}
