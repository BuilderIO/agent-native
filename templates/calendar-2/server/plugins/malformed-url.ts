import { defineNitroPlugin } from "@agent-native/core/server";

export default defineNitroPlugin((nitroApp) => {
  nitroApp.h3.config.allowMalformedURL = true;
});
