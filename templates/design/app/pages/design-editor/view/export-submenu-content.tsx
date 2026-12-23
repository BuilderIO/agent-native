import {
  MenuItem,
  MenuSeparator,
  MenuSubmenuPopup,
} from "@agent-native/toolkit/ui/base-ui/menu";

import type { EditorActiveScreenAndGeometry } from "../domains/use-editor-active-screen-and-geometry";
import type { EditorCore } from "../domains/use-editor-core";
import type { EditorExportAndHandoff } from "../domains/use-editor-export-and-handoff";
import type { EditorFilesAndSaving } from "../domains/use-editor-files-and-saving";
import type { EditorGenerationAndAccess } from "../domains/use-editor-generation-and-access";
import { shouldDisableExportsUntilCanvasFramesExist } from "../selection-state";

type ExportProps = {
  editorCore: EditorCore;
  editorGenerationAndAccess: EditorGenerationAndAccess;
  editorFilesAndSaving: EditorFilesAndSaving;
  editorActiveScreenAndGeometry: EditorActiveScreenAndGeometry;
  editorExportAndHandoff: EditorExportAndHandoff;
  alwaysShowPdf?: boolean;
};

export function getExportCommands({
  editorCore,
  editorGenerationAndAccess,
  editorFilesAndSaving,
  editorActiveScreenAndGeometry,
  editorExportAndHandoff,
  alwaysShowPdf = false,
}: ExportProps) {
  const { t, viewMode } = editorCore;
  const {
    exportHtmlMutation,
    exportZipMutation,
    generating,
    pendingGenerationActive,
  } = editorGenerationAndAccess;
  const { overviewScreens, canvasFrameGeometryById } = editorFilesAndSaving;
  const { activeFile } = editorActiveScreenAndGeometry;
  const {
    handleDownloadHtml,
    handleDownloadHubspotHtml,
    hubspotHtmlExporting,
    canExportHubspotHtml,
    handleDownloadPng,
    pngExporting,
    handleDownloadSvg,
    svgExporting,
    handleDownloadFigmaSvg,
    figmaSvgExporting,
    handleDownloadZip,
    handleDownloadAllScreensPdf,
    handleCopyCodingHandoff,
    codingHandoffLoading,
  } = editorExportAndHandoff;

  const canExportAllScreens =
    viewMode === "overview" && overviewScreens.length >= 2;
  const hasExportableScreen = overviewScreens.length > 0;
  const exportsUnavailable = shouldDisableExportsUntilCanvasFramesExist({
    canvasFrameCount: Object.keys(canvasFrameGeometryById).length,
    generating,
    pendingGenerationActive,
  });

  const unavailable = !hasExportableScreen || !activeFile || exportsUnavailable;
  return [
    {
      label: t("designEditor.downloadHtml"),
      run: handleDownloadHtml,
      disabled: unavailable || exportHtmlMutation.isPending,
    },
    {
      label: t("designEditor.exportHubspotHtml"),
      run: handleDownloadHubspotHtml,
      disabled:
        !canExportHubspotHtml || exportsUnavailable || hubspotHtmlExporting,
    },
    {
      label: t("designEditor.downloadPng"),
      run: () => handleDownloadPng(),
      disabled: unavailable || pngExporting,
    },
    {
      label: t("designEditor.downloadSvg"),
      run: () => handleDownloadSvg(),
      disabled: unavailable || svgExporting,
    },
    {
      label: t("designEditor.downloadFigmaSvg"),
      run: () => handleDownloadFigmaSvg(),
      disabled: unavailable || figmaSvgExporting,
    },
    {
      label: t("designEditor.downloadZip"),
      run: handleDownloadZip,
      disabled: unavailable || exportZipMutation.isPending,
    },
    ...(alwaysShowPdf || canExportAllScreens
      ? [
          {
            label: t("designEditor.downloadPdfAllScreens"),
            run: handleDownloadAllScreensPdf,
            disabled:
              !canExportAllScreens || exportsUnavailable || pngExporting,
          },
        ]
      : []),
    {
      label: t("designEditor.copyCodingHandoff"),
      run: handleCopyCodingHandoff,
      disabled: unavailable || codingHandoffLoading,
      separator: true,
    },
  ];
}

export function ExportMenuItems(props: ExportProps) {
  return (
    <>
      {getExportCommands(props).flatMap((command) => [
        command.separator && <MenuSeparator key="separator" />,
        <MenuItem
          key={command.label}
          onClick={() => void command.run()}
          disabled={command.disabled}
        >
          {command.label}
        </MenuItem>,
      ])}
    </>
  );
}

export function ExportSubmenuContent(props: ExportProps) {
  return (
    <MenuSubmenuPopup>
      <ExportMenuItems {...props} />
    </MenuSubmenuPopup>
  );
}
