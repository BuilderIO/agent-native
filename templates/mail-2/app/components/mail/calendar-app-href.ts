import { appBasePath } from "@agent-native/core/client/api-path";
import { buildOpenRoutePath } from "@agent-native/core/client/navigation";

/**
 * Calendar is its own app in the workspace. A workspace host mounts every app
 * at a root-level base (`/mail-2`, `/calendar-2`), so the sibling's own path is
 * right there; a standalone deploy has no sibling mount and goes through the
 * framework open route instead of a `/calendar` path under our base.
 */
export function calendarAppHref(basePath: string = appBasePath()): string {
  const base = basePath.replace(/\/+$/, "");
  if (base)
    return `${base.slice(0, Math.max(base.lastIndexOf("/"), 0))}/calendar-2`;
  return buildOpenRoutePath({
    app: "calendar",
    view: "calendar",
    to: "/calendar-2",
  });
}
