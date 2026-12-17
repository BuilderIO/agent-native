import { getAppConfig } from "@agent-native/core/server";
import { createH3SSRHandler } from "@agent-native/core/server/ssr-handler";
import { defineEventHandler, sendRedirect } from "h3";

import { calendarDottedDeepLinkServerTarget } from "../../app/lib/calendar-route-boundaries";

const renderApp = createH3SSRHandler(
  () => import("virtual:react-router/server-build"),
);

export default defineEventHandler((event) => {
  const basePath = getAppConfig().app.basePath?.replace(/\/+$/, "") ?? "";
  const pathname =
    basePath && event.url.pathname.startsWith(`${basePath}/`)
      ? event.url.pathname.slice(basePath.length)
      : event.url.pathname;
  const target = calendarDottedDeepLinkServerTarget(pathname, event.url.search);
  return target
    ? sendRedirect(event, `${basePath}${target}`, 302)
    : renderApp(event);
});
