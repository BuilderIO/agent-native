import type { ZoneCatalogRequest } from "./calendar-time-zone-catalog.worker";
import {
  hasZoneCatalog,
  rememberZoneCatalog,
  type ZoneEntry,
} from "./calendar-time-zones";

export function warmCalendarTimeZoneCatalog(locale: string) {
  const now = new Date();
  if (typeof Worker === "undefined" || hasZoneCatalog(now, locale)) return;

  let worker: Worker;
  try {
    worker = new Worker(
      new URL("./calendar-time-zone-catalog.worker.ts", import.meta.url),
      { type: "module" },
    );
  } catch (error) {
    console.warn("[calendar-2] Could not warm the time zone catalog", error);
    return;
  }

  const stop = () => {
    worker.onmessage = null;
    worker.onerror = null;
    worker.onmessageerror = null;
    worker.terminate();
  };
  worker.onmessage = ({ data }: MessageEvent<ZoneEntry[]>) => {
    if (
      Math.floor(Date.now() / 3_600_000) ===
      Math.floor(now.getTime() / 3_600_000)
    ) {
      rememberZoneCatalog(data, now, locale);
    }
    stop();
  };
  worker.onerror = (event) => {
    event.preventDefault();
    stop();
  };
  worker.onmessageerror = stop;
  worker.postMessage({
    at: now.getTime(),
    locale,
  } satisfies ZoneCatalogRequest);
  return stop;
}
