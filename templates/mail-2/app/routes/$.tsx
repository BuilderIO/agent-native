import { inboundLegacyResponse } from "../lib/inbound-legacy-route";

function routeLoader({ request }: { request: Request }) {
  return inboundLegacyResponse(request);
}

export const loader = routeLoader;
export const clientLoader = routeLoader;

export default function LegacyDestinationRoute() {
  return null;
}
