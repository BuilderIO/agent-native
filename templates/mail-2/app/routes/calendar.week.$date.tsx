import { inboundCalendarResponse } from "../lib/inbound-folder-route";

function routeLoader({ request }: { request: Request }) {
  return inboundCalendarResponse(request);
}

export const loader = routeLoader;
export const clientLoader = routeLoader;

export default function CalendarWeekRoute() {
  return null;
}
