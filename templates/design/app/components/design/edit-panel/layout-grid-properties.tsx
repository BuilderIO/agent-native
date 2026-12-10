import { useT } from "@agent-native/core/client/i18n";
import {
  Cross2Icon,
  EyeClosedIcon,
  EyeOpenIcon,
  GridIcon,
  PlusIcon,
} from "@radix-ui/react-icons";
import {
  DEFAULT_LAYOUT_GRID,
  MAX_LAYOUT_GRID_SIZE,
  MIN_LAYOUT_GRID_SIZE,
  type LayoutGrid,
} from "@shared/layout-grid";

import { ScrubStyleInput } from "./field-primitives";
import { SectionIconButton, SectionIconToggle } from "./inspector-controls";
import { PanelSection } from "./panel-primitives";

export function LayoutGridProperties({
  grid,
  onChange,
  readOnly = false,
}: {
  grid: LayoutGrid | null;
  onChange: (next: Partial<LayoutGrid> | null) => void;
  readOnly?: boolean;
}) {
  const t = useT();

  return (
    <PanelSection
      title={t("editPanel.sections.layoutGrid")}
      actions={
        readOnly ? null : grid ? (
          <>
            <SectionIconToggle
              label={
                grid.visible
                  ? t("editPanel.labels.hideGrid")
                  : t("editPanel.labels.showGrid")
              }
              active={!grid.visible}
              onClick={() => onChange({ ...grid, visible: !grid.visible })}
            >
              {grid.visible ? (
                <EyeOpenIcon className="size-3.5" />
              ) : (
                <EyeClosedIcon className="size-3.5" />
              )}
            </SectionIconToggle>
            <SectionIconButton
              label={t("editPanel.labels.removeGrid")}
              onClick={() => onChange(null)}
            >
              <Cross2Icon className="size-3.5" />
            </SectionIconButton>
          </>
        ) : (
          <SectionIconButton
            label={t("editPanel.labels.addGrid")}
            onClick={() => onChange(DEFAULT_LAYOUT_GRID)}
          >
            <PlusIcon className="size-3.5" />
          </SectionIconButton>
        )
      }
    >
      {grid ? (
        <div className="flex min-w-0 flex-col gap-1">
          <ScrubStyleInput
            label={t("editPanel.labels.size")}
            ariaLabel={t("editPanel.sections.layoutGrid")}
            icon={GridIcon}
            hideIcon={false}
            value={`${grid.size}px`}
            onChange={(size) => onChange({ ...grid, size })}
            min={MIN_LAYOUT_GRID_SIZE}
            max={MAX_LAYOUT_GRID_SIZE}
            precision={0}
            disabled={readOnly}
          />
        </div>
      ) : null}
    </PanelSection>
  );
}
