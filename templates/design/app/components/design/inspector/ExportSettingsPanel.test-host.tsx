import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { Button } from "@agent-native/toolkit/ui/base-ui/button";
import { TooltipProvider } from "@agent-native/toolkit/ui/base-ui/tooltip";
import { type MutableRefObject } from "react";
import { vi } from "vitest";

import enUS from "../../../i18n/en-US";
import {
  ExportSettingsPanel,
  useExportRows,
  type ExportSettingsPanelProps,
} from "./ExportSettingsPanel";

export type ExportRowsApi = ReturnType<typeof useExportRows>;

export function ExportPanelHost({
  apiRef,
  ...props
}: Partial<Omit<ExportSettingsPanelProps, "rows">> & {
  apiRef?: MutableRefObject<ExportRowsApi | null>;
}) {
  const exportRows = useExportRows();
  if (apiRef) apiRef.current = exportRows;
  return (
    <AgentNativeI18nProvider catalog={{ messages: enUS }}>
      <TooltipProvider>
        <Button type="button" data-test-add-export onClick={exportRows.addRow}>
          Add
        </Button>
        <ExportSettingsPanel
          rows={exportRows.rows}
          onPatchRow={exportRows.patchRow}
          onRemoveRow={exportRows.removeRow}
          layerName="Hero"
          formats={["png", "jpg", "webp", "svg", "pdf"]}
          onExport={vi.fn()}
          {...props}
        />
      </TooltipProvider>
    </AgentNativeI18nProvider>
  );
}
