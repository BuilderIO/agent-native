import {
  loadAppCatalogs,
  type AppCatalog,
} from "./advertised-catalog.harness.js";

const loads = new Map<string, Promise<AppCatalog[]>>();

export function loadSharedAppCatalogs(
  only?: readonly string[],
): Promise<AppCatalog[]> {
  const key = JSON.stringify(only ?? null);
  let load = loads.get(key);
  if (!load) {
    load = loadAppCatalogs(only);
    loads.set(key, load);
  }
  return load;
}
