import { createCoreRoutesPlugin } from "@agent-native/core/server";

export default createCoreRoutesPlugin({
  googleOAuthManagedConnection: "not_applicable",
  envKeys: [
    { key: "GOOGLE_CLIENT_ID", label: "Google OAuth Client ID" },
    { key: "GOOGLE_CLIENT_SECRET", label: "Google OAuth Client Secret" },
  ],
});
