import { useT } from "@agent-native/core/client/i18n";
import { Spinner } from "@agent-native/toolkit/ui/base-ui/spinner";
import { IconCheck, IconCircle } from "@tabler/icons-react";

import {
  APP_SETUP_STEP_KEYS,
  appSetupStep,
  useAppSetupProgress,
} from "./app-setup-progress";

export function AppSetupProgressCard() {
  const t = useT();
  const progress = useAppSetupProgress();
  if (!progress) return null;
  const active = appSetupStep(progress.message);
  return (
    <div
      role="status"
      className="mx-4 mb-2 mt-1 rounded-lg border border-line bg-surface-raised px-3 py-2.5"
    >
      <div className="mb-2 type-label text-fg">
        {t("fusionApp.setup.title")}
      </div>
      <ol className="flex flex-col gap-1.5">
        {APP_SETUP_STEP_KEYS.map((key, i) => (
          <li
            key={key}
            className={`flex items-center gap-2 type-body-small ${i > active ? "text-fg-muted" : "text-fg"}`}
          >
            <span className="flex size-4 items-center justify-center">
              {i < active ? (
                <IconCheck size={14} />
              ) : i === active ? (
                <Spinner />
              ) : (
                <IconCircle size={12} />
              )}
            </span>
            {t(`fusionApp.setup.${key}`)}
          </li>
        ))}
      </ol>
    </div>
  );
}
