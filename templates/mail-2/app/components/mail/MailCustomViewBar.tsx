import { useT } from "@agent-native/core/client/i18n";
import { CustomViewChip } from "@agent-native/toolkit/app/house/custom-view-ui";

import "@agent-native/toolkit/app/house/custom-view-ui.css";
import type { MailCustomViewState } from "./use-mail-custom-view";

export function MailCustomViewBar({ view }: { view: MailCustomViewState }) {
  const t = useT();
  const status =
    view.status === "expired"
      ? t("mail.customView.expired")
      : view.status === "unavailable" || view.status === "dismissed"
        ? t("mail.customView.unavailable")
        : null;
  const rules = view.sections.filter((section) => section.rule);
  const rule = rules.length === 1 ? rules[0] : undefined;
  return (
    <div
      className="flex min-w-0 max-w-[45%] shrink-0 items-center gap-2"
      data-mail-custom-view
    >
      {view.title || status ? (
        <CustomViewChip
          title={view.title ?? status ?? ""}
          {...(view.title ? { count: view.selectedItems.size } : {})}
          dismissLabel={t("mail.customView.dismiss")}
          onDismiss={() => void view.dismiss()}
          save={
            rule
              ? {
                  label: t("mail.customView.saveFilter"),
                  disabled: view.savingSectionId !== undefined,
                  onClick: () => void view.saveFilter(rule),
                }
              : undefined
          }
        />
      ) : null}
      {view.missingCount > 0 ? (
        <p role="status" className="px-4 pb-2 text-xs text-muted-foreground">
          {view.missingCount === 1
            ? t("mail.customView.oneMissing")
            : t("mail.customView.manyMissing", { count: view.missingCount })}
        </p>
      ) : null}
    </div>
  );
}
