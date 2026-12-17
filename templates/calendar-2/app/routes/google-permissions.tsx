import type { LinksFunction, MetaFunction } from "react-router";

import { GooglePermissionsPage } from "@/components/GooglePermissionsPage";

import stylesheet from "@/components/GooglePermissionsPage.css?url";

export const meta: MetaFunction = () => [
  { title: "Calendar | Google permissions" },
];

export const links: LinksFunction = () => [
  { rel: "stylesheet", href: stylesheet },
];

export default function GooglePermissionsRoute() {
  return <GooglePermissionsPage />;
}
