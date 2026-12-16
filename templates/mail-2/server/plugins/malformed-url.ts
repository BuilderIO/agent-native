import { getH3App } from "@agent-native/core/server";

import {
  escapeMalformedThreadUrl,
  isMalformedThreadUrl,
} from "../../shared/malformed-thread-url.js";

type MailNitroApp = {
  h3?: {
    config?: {
      allowMalformedURL?: boolean;
    };
  };
};

export default function allowMalformedUrls(nitroApp: MailNitroApp): void {
  const config = nitroApp.h3?.config;
  if (!config) throw new Error("Mail H3 configuration is unavailable");
  config.allowMalformedURL = true;
  getH3App(nitroApp).use((event) => {
    if (
      (event.req.method !== "GET" && event.req.method !== "HEAD") ||
      !isMalformedThreadUrl(event.url.pathname)
    )
      return;
    const url = new URL(event.req.url);
    url.pathname = escapeMalformedThreadUrl(url.pathname);
    return new Response(null, {
      status: 302,
      headers: { Location: `${url.pathname}${url.search}` },
    });
  });
}
