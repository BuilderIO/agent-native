import { MemoryRouter, Route, Routes, useSearchParams } from "react-router";

import { StoreApps } from "./store-apps";
import { StoreModsPage } from "./store-mods-page";

function AppsRoute() {
  const [params] = useSearchParams();
  return params.get("tab") === "mods" ? <StoreModsPage /> : <StoreApps />;
}

// Tests only: the Apps and Mods routes, so links between the pages navigate.
export function StorePages({ at }: { at: string }) {
  return (
    <MemoryRouter initialEntries={[at]}>
      <Routes>
        {["/apps/mods/", "/:locale/apps/mods/"].map((path) => (
          <Route key={path} path={path} element={<StoreModsPage />} />
        ))}
        <Route path="*" element={<AppsRoute />} />
      </Routes>
    </MemoryRouter>
  );
}
