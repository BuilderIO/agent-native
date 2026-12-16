import { inboundAccountFolderResponse } from "../lib/inbound-folder-route";

function routeLoader({ request }: { request: Request }): Response {
  return inboundAccountFolderResponse(request);
}

export const loader = routeLoader;
export const clientLoader = routeLoader;

export default function AccountFolderRoute() {
  return null;
}
