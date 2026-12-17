import { memo } from "react";

import { inlineCardRedirect } from "@/lib/inline-card-redirect";

import HomeRoute from "./home";

const MemoizedHomeRoute = memo(HomeRoute);

export function loader({ request }: { request: Request }) {
  return inlineCardRedirect(request);
}

export function clientLoader({ request }: { request: Request }) {
  return inlineCardRedirect(request);
}

export default function StudioShell() {
  return <MemoizedHomeRoute />;
}
