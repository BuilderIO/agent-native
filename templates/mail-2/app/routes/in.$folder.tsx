import { inboundFolderResponse } from "../lib/inbound-folder-route";

function routeLoader({ request }: { request: Request }) {
  return inboundFolderResponse(request);
}

export const loader = routeLoader;
export const clientLoader = routeLoader;

export default function InFolderRoute() {
  return null;
}
