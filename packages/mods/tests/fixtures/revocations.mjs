// Real subprocess CLI tests use a local Git fixture and never call the live registry.
const originalFetch = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  if (
    url !==
      "https://labs.agent-native.com/dispatch/_agent-native/community-apps/revocations" &&
    url !==
      "https://labs.agent-native.com/dispatch/_agent-native/community-mod-review/revocations"
  )
    return originalFetch(url, options);
  if (process.env.FIXTURE_REVOCATIONS === "offline") throw new Error("Offline");
  return Response.json({
    revoked: JSON.parse(process.env.FIXTURE_REVOCATIONS ?? "[]"),
  });
};
