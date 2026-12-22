import {
  MemoryRouter,
  Route,
  Routes,
  useNavigate,
  useSearchParams,
} from "react-router";

import { StoreApps } from "./store-apps";
import { StoreModsPage } from "./store-mods-page";

function AppsRoute() {
  const [params] = useSearchParams();
  return params.get("tab") === "mods" ? <StoreModsPage /> : <StoreApps />;
}

// i18n-ignore: test-only button, never rendered on the site
const browserBack = "Browser back";

function BrowserBack() {
  const navigate = useNavigate();
  return <button onClick={() => void navigate(-1)}>{browserBack}</button>;
}

// Tests only: the Apps and Mods routes, so links between the pages navigate.
export function StorePages({ at }: { at: string }) {
  return (
    <MemoryRouter initialEntries={[at]}>
      <BrowserBack />
      <Routes>
        {["/apps/mods/", "/:locale/apps/mods/"].map((path) => (
          <Route key={path} path={path} element={<StoreModsPage />} />
        ))}
        <Route path="*" element={<AppsRoute />} />
      </Routes>
    </MemoryRouter>
  );
}

/** A rendered page with its escaped characters turned back, for finding guide text and links in it. */
export function decodeHtml(html: string) {
  return html
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&gt;", ">")
    .replaceAll("&lt;", "<")
    .replaceAll("&amp;", "&");
}
