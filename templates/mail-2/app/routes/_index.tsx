import { redirectEmbeddedMailCard } from "../lib/mail-card-route";
import { mail2RootRouteLoader } from "../lib/root-route-loader";
import HomePage from "./home";

export function loader({ request }: { request: Request }) {
  return redirectEmbeddedMailCard(request) ?? mail2RootRouteLoader(request);
}

export function clientLoader({ request }: { request: Request }) {
  return redirectEmbeddedMailCard(request);
}
export { shouldRevalidateWorkspaceRoute as shouldRevalidate } from "../components/mail/mail-workspace-route";

export default HomePage;
