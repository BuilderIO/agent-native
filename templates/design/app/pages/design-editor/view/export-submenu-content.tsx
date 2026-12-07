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

export function ExportMenuItems({
  editorCore,
  editorGenerationAndAccess,
  editorFilesAndSaving,
  editorActiveScreenAndGeometry,
  editorExportAndHandoff,
  alwaysShowPdf = false,
}: {
  editorCore: EditorCore;
  editorGenerationAndAccess: EditorGenerationAndAccess;
  editorFilesAndSaving: EditorFilesAndSaving;
  editorActiveScreenAndGeometry: EditorActiveScreenAndGeometry;
  editorExportAndHandoff: EditorExportAndHandoff;
  alwaysShowPdf?: boolean;
}) {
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

  return (
    <>
      <MenuItem
        onClick={() => void handleDownloadHtml()}
        disabled={
          !hasExportableScreen ||
          !activeFile ||
          exportsUnavailable ||
          exportHtmlMutation.isPending
        }
      >
        {t("designEditor.downloadHtml")}
      </MenuItem>
      <MenuItem
        onClick={() => void handleDownloadHubspotHtml()}
        disabled={
          !canExportHubspotHtml || exportsUnavailable || hubspotHtmlExporting
        }
      >
        {t("designEditor.exportHubspotHtml")}
      </MenuItem>
      <MenuItem
        onClick={() => void handleDownloadPng()}
        disabled={
          !hasExportableScreen ||
          !activeFile ||
          exportsUnavailable ||
          pngExporting
        }
      >
        {t("designEditor.downloadPng")}
      </MenuItem>
      <MenuItem
        onClick={() => void handleDownloadSvg()}
        disabled={
          !hasExportableScreen ||
          !activeFile ||
          exportsUnavailable ||
          svgExporting
        }
      >
        {t("designEditor.downloadSvg")}
      </MenuItem>
      <MenuItem
        onClick={() => void handleDownloadFigmaSvg()}
        disabled={
          !hasExportableScreen ||
          !activeFile ||
          exportsUnavailable ||
          figmaSvgExporting
        }
      >
        {t("designEditor.downloadFigmaSvg")}
      </MenuItem>
      <MenuItem
        onClick={() => void handleDownloadZip()}
        disabled={
          !hasExportableScreen ||
          !activeFile ||
          exportsUnavailable ||
          exportZipMutation.isPending
        }
      >
        {t("designEditor.downloadZip")}
      </MenuItem>
      {alwaysShowPdf || canExportAllScreens ? (
        <MenuItem
          onClick={() => void handleDownloadAllScreensPdf()}
          disabled={
            !hasExportableScreen ||
            !canExportAllScreens ||
            exportsUnavailable ||
            pngExporting
          }
        >
          {t("designEditor.downloadPdfAllScreens")}
        </MenuItem>
      ) : null}
      <MenuSeparator />
      <MenuItem
        onClick={handleCopyCodingHandoff}
        disabled={
          !hasExportableScreen ||
          !activeFile ||
          exportsUnavailable ||
          codingHandoffLoading
        }
      >
        {t("designEditor.copyCodingHandoff")}
      </MenuItem>
    </>
  );
}

export function ExportSubmenuContent(props: {
  editorCore: EditorCore;
  editorGenerationAndAccess: EditorGenerationAndAccess;
  editorFilesAndSaving: EditorFilesAndSaving;
  editorActiveScreenAndGeometry: EditorActiveScreenAndGeometry;
  editorExportAndHandoff: EditorExportAndHandoff;
}) {
  return (
    <MenuSubmenuPopup>
      <ExportMenuItems {...props} />
    </MenuSubmenuPopup>
  );
}
