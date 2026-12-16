export function isNativeMobileApp(): boolean {
  if (typeof window === "undefined") return false;
  const hostWindow = window as Window & {
    __AGENT_NATIVE_MOBILE_APP__?: unknown;
    ReactNativeWebView?: unknown;
  };
  if (hostWindow.__AGENT_NATIVE_MOBILE_APP__ === true) return true;
  if (hostWindow.ReactNativeWebView !== undefined) return true;
  if (document.documentElement.dataset.agentNativeHost === "mobile") {
    return true;
  }
  return /AgentNativeMobile/i.test(window.navigator.userAgent);
}
