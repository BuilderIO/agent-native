import { defineEventHandler, sendRedirect } from "h3";

import { isMalformedPercentPath } from "../../shared/malformed-url.js";

export default defineEventHandler((event) => {
  if (event.method !== "GET" && event.method !== "HEAD") return;
  if (!isMalformedPercentPath(event.url.pathname)) return;
  return sendRedirect(event, "/", 302);
});
