import type { useFormatters, useT } from "@agent-native/core/client/i18n";

const AN_STUDIO_LIMIT_CODE = "an_studio_limit_reached";

export function anStudioLimitNotice(
  error: unknown,
  t: ReturnType<typeof useT>,
  formatDate: ReturnType<typeof useFormatters>["formatDate"],
): string | null {
  const { errorCode, details } = (error ?? {}) as {
    errorCode?: unknown;
    details?: { kind?: unknown; resetsAt?: unknown; count?: unknown };
  };
  if (errorCode !== AN_STUDIO_LIMIT_CODE) return null;
  if (details?.kind === "apps") {
    return t("anStudioLimit.apps", { count: Number(details.count) });
  }
  if (typeof details?.resetsAt !== "string") return null;
  const time = formatDate(details.resetsAt, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
    timeZoneName: "short",
  });
  return t(
    details.kind === "monthly"
      ? "anStudioLimit.monthly"
      : "anStudioLimit.daily",
    { time },
  );
}
