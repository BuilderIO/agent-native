import { useEffect, useState } from "react";

type UnauthorizedHandler = () => void;

const handlers = new Set<UnauthorizedHandler>();
let installed = false;

function requestUrl(input: RequestInfo | URL): string | null {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  if (input instanceof Request) return input.url;
  return null;
}

function isSessionProbe(url: string): boolean {
  return url.includes("/auth/session");
}

export function installCalendarUnauthorizedWatch(
  handler: UnauthorizedHandler,
): () => void {
  handlers.add(handler);
  if (installed || typeof window === "undefined")
    return () => handlers.delete(handler);
  installed = true;
  const original = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const response = await original(input, init);
    if (response.status === 401) {
      const url = requestUrl(input);
      if (url?.includes("/_agent-native/") && !isSessionProbe(url)) {
        for (const listener of handlers) listener();
      }
    }
    return response;
  };
  return () => handlers.delete(handler);
}

export function useCalendarSessionUnauthorized(): boolean {
  const [unauthorized, setUnauthorized] = useState(false);
  useEffect(
    () => installCalendarUnauthorizedWatch(() => setUnauthorized(true)),
    [],
  );
  return unauthorized;
}
