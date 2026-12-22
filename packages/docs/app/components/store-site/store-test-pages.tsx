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

function BrowserBack() {
  const navigate = useNavigate();
  return (
    <button onClick={() => void navigate(-1)}>
      {/* i18n-ignore */}
      Browser back
    </button>
  );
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
