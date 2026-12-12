import { useFormatters, useT } from "@agent-native/core/client/i18n";
import { toast } from "@agent-native/toolkit/ui/base-ui/toast";

import { sendToDesignAgentChat } from "@/lib/agent-chat";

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

export const isAnStudioAppLimit = (error: unknown): boolean =>
  (error as { errorCode?: unknown } | null)?.errorCode ===
    AN_STUDIO_LIMIT_CODE &&
  (error as { details?: { kind?: unknown } }).details?.kind === "apps";

export const DELETE_OLD_APP_CONTEXT =
  "The user is at their app limit. Offer to delete one of their older apps " +
  "(list-designs, then delete-design once they pick one). Do not offer an upgrade.";

export function useReportAnStudioLimit(): (error: unknown) => boolean {
  const t = useT();
  const { formatDate } = useFormatters();
  return (error) => {
    const notice = anStudioLimitNotice(error, t, formatDate);
    if (!notice) return false;
    toast.add({
      id: "an-studio-limit",
      type: "error",
      title: notice,
      timeout: 0,
      ...(isAnStudioAppLimit(error) && {
        actionProps: {
          children: t("anStudioLimit.deleteApp"),
          onClick: () =>
            sendToDesignAgentChat({
              message: t("anStudioLimit.deleteApp"),
              context: DELETE_OLD_APP_CONTEXT,
              submit: true,
            }),
        },
      }),
    });
    return true;
  };
}
