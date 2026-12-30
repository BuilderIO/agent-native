export function isPublicDispatchHost(): boolean {
  if (typeof location === "undefined") return false;
  return (
    location.hostname === "apps.agent-native.com" ||
    location.hostname === "labs.agent-native.com"
  );
}
