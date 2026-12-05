import { useT } from "@agent-native/core/client/i18n";
import type { GradientPaneLabels } from "@agent-native/toolkit/ui/base-ui/gradient-pane";

export function useGradientPaneLabels(): Partial<GradientPaneLabels> {
  const t = useT();
  return {
    settings: t("editPanel.colorPicker.gradientSettings"),
    reverse: t("editPanel.colorPicker.reverseStops"),
    rotate: t("editPanel.colorPicker.rotateGradient"),
    addStop: t("editPanel.colorPicker.addStop"),
    removeStop: t("editPanel.colorPicker.removeStop"),
    stopColor: t("editPanel.colorPicker.stopColor"),
    editStopColor: t("editPanel.colorPicker.editStopColor"),
    stopOpacity: t("editPanel.colorPicker.stopOpacity"),
    stopLabel: (index: number) =>
      t("editPanel.colorPicker.stopLabel", { index: index + 1 }),
  };
}
