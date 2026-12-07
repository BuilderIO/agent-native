import { useT } from "@agent-native/core/client/i18n";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "@agent-native/toolkit/ui/base-ui/select";

import {
  INTERACT_ZOOM_FIT,
  INTERACT_ZOOM_STEPS,
  formatInteractZoomLabel,
  isInteractZoomChoice,
  type InteractZoomChoice,
} from "@/pages/design-editor/interact-zoom";

/**
 * The only way to zoom the Interact preview: the wheel, a pinch, a drag and the
 * zoom shortcuts all belong to the page. The label always reads the scale the
 * preview is at, so Fit shows the percentage it resolved to.
 */
export function InteractZoomControl({
  zoom,
  choice,
  onChange,
}: {
  zoom: number;
  choice: InteractZoomChoice;
  onChange: (choice: InteractZoomChoice) => void;
}) {
  const t = useT();
  return (
    <Select
      aria-label={t("designEditor.responsiveInteract.zoom")}
      value={String(choice)}
      onValueChange={(next) => {
        const parsed = next === INTERACT_ZOOM_FIT ? next : Number(next);
        if (isInteractZoomChoice(parsed)) onChange(parsed);
      }}
    >
      <SelectTrigger data-design-interact-zoom className="tabular-nums">
        <SelectValue>{formatInteractZoomLabel(zoom)}</SelectValue>
      </SelectTrigger>
      <SelectPopup>
        <SelectItem value={INTERACT_ZOOM_FIT}>
          {t("designEditor.responsiveInteract.zoomFitOption")}
        </SelectItem>
        {INTERACT_ZOOM_STEPS.map((step) => (
          <SelectItem key={step} value={String(step)} className="tabular-nums">
            {formatInteractZoomLabel(step)}
          </SelectItem>
        ))}
      </SelectPopup>
    </Select>
  );
}
