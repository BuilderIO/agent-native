import { recheckSessionAfterUnauthorized } from "@agent-native/core/client/use-session";

function isApplicationStateRequest(input: RequestInfo | URL) {
  const url =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.href
        : input.url;
  return /(?:^|\/)_agent-native\/application-state(?:\/|$)/.test(
    new URL(url, window.location.href).pathname,
  );
}

export function installApplicationStateSessionRecovery(
  recheck: () => void = recheckSessionAfterUnauthorized,
) {
  if (typeof window === "undefined") return () => {};

  const originalFetch = window.fetch;
  const recoveryFetch: typeof fetch = (input, init) =>
    originalFetch.call(window, input, init).then((response) => {
      if (response.status === 401 && isApplicationStateRequest(input))
        recheck();
      return response;
    });

  window.fetch = recoveryFetch;
  return () => {
    if (window.fetch === recoveryFetch) window.fetch = originalFetch;
  };
}
