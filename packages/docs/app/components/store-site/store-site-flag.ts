import { data } from "react-router";

export const STORE_SITE_ENABLED = import.meta.env.VITE_STORE_SITE === "true";

export function storePageLoader() {
  return STORE_SITE_ENABLED ? null : data(null, { status: 404 });
}
