const RELOADED_KEY = "calendar-2:studio-chunk-reloaded";

type ReloadStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export async function loadWithSingleReload<T>(
  load: () => Promise<T>,
  readStorage: () => ReloadStorage = () => window.sessionStorage,
): Promise<T> {
  let loaded: T;
  try {
    loaded = await load();
  } catch (error) {
    if (claimReload(readStorage)) throw error;
    throw Object.assign(
      new Error("The module failed to load and will not auto-reload"),
      { cause: error },
    );
  }
  releaseStudioChunkReload(readStorage);
  return loaded;
}

function claimReload(readStorage: () => ReloadStorage): boolean {
  try {
    const storage = readStorage();
    if (storage.getItem(RELOADED_KEY) !== null) return false;
    storage.setItem(RELOADED_KEY, "1");
    return true;
  } catch (error) {
    console.warn("[calendar-2] Cannot bound chunk reloads", error);
    return false;
  }
}

export function releaseStudioChunkReload(
  readStorage: () => ReloadStorage = () => window.sessionStorage,
): void {
  try {
    readStorage().removeItem(RELOADED_KEY);
  } catch (error) {
    console.warn("[calendar-2] Cannot reset the chunk reload", error);
  }
}
