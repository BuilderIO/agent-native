import { useExperienceProfile } from "@agent-native/core/client/experience-profiles";
import { useT } from "@agent-native/core/client/i18n";
import { createContext, useContext, useEffect, type ReactNode } from "react";

import { applyVisualTheme } from "../../lib/visual-theme";
import { Button } from "../ui/button";

const MailExperienceContext = createContext<ReturnType<
  typeof useExperienceProfile
> | null>(null);
export const useMailExperience = () => useContext(MailExperienceContext);

export function MailExperienceProvider({ children }: { children: ReactNode }) {
  const experience = useExperienceProfile();
  const t = useT();
  const native = experience.data?.values["mail-2.native-workspace"] === true;
  useEffect(() => {
    if (!experience.data) return;
    const root = document.documentElement;
    root.dataset.experienceProfile = experience.data.profile;
    if (native) root.dataset.mailNative = "true";
    else delete root.dataset.mailNative;
    applyVisualTheme(
      root,
      native ? "agent-native" : "original",
      experience.data.referenceAvailable,
    );
    return () => {
      delete root.dataset.experienceProfile;
      delete root.dataset.mailNative;
    };
  }, [experience.data, native]);
  return (
    <MailExperienceContext.Provider value={experience}>
      {experience.isError && !experience.data ? (
        <div
          role="alert"
          data-floating-window
          className="fixed bottom-4 left-4 z-50 flex items-center gap-3 rounded-lg border border-border bg-background p-3 text-sm"
        >
          {t("experience.switchFailed")}
          <Button onClick={() => void experience.refetch()}>
            {t("experience.retry")}
          </Button>
        </div>
      ) : null}
      {children}
    </MailExperienceContext.Provider>
  );
}
