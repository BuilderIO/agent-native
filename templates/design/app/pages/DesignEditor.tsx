import { useParams } from "react-router";

import {
  DesignStylesheetsContext,
  designStylesheetsKey,
} from "@/components/design/design-canvas/linked-stylesheets";
import { useContainHorizontalOverscroll } from "@/hooks/use-contain-horizontal-overscroll";
import { ReviewAgentProvider } from "@/lib/review-agent/review-agent-context";
import { useReviewAgentRequests } from "@/lib/review-agent/use-review-agent-requests";

import { AgentChatContextBookkeeping } from "./design-editor/agent-chat-context-bookkeeping";
import { useDesignAgentSelect } from "./design-editor/design-agent-select";
import { renderDesignEditorView } from "./design-editor/design-editor-view";
import { useEditorActiveScreenAndGeometry } from "./design-editor/domains/use-editor-active-screen-and-geometry";
import { useEditorCanvasAndScreens } from "./design-editor/domains/use-editor-canvas-and-screens";
import { useEditorClipboard } from "./design-editor/domains/use-editor-clipboard";
import { useEditorContentAndComponents } from "./design-editor/domains/use-editor-content-and-components";
import { useEditorCore } from "./design-editor/domains/use-editor-core";
import { useEditorEditCommands } from "./design-editor/domains/use-editor-edit-commands";
import { useEditorExportAndHandoff } from "./design-editor/domains/use-editor-export-and-handoff";
import { useEditorFilesAndSaving } from "./design-editor/domains/use-editor-files-and-saving";
import { useEditorGenerationAndAccess } from "./design-editor/domains/use-editor-generation-and-access";
import { useEditorHistory } from "./design-editor/domains/use-editor-history";
import { useEditorLayerActions } from "./design-editor/domains/use-editor-layer-actions";
import { useEditorLayerModels } from "./design-editor/domains/use-editor-layer-models";
import { useEditorLayoutAndStructure } from "./design-editor/domains/use-editor-layout-and-structure";
import { useEditorLiveEditsAndPresence } from "./design-editor/domains/use-editor-live-edits-and-presence";
import { useEditorModes } from "./design-editor/domains/use-editor-modes";
import { useEditorScreenChangeHandlers } from "./design-editor/domains/use-editor-screen-change-handlers";
import { useEditorScreenInspector } from "./design-editor/domains/use-editor-screen-inspector";
import { useEditorScreenRendering } from "./design-editor/domains/use-editor-screen-rendering";
import { useEditorSelectionAndStyles } from "./design-editor/domains/use-editor-selection-and-styles";
import { useEditorSourceAndSync } from "./design-editor/domains/use-editor-source-and-sync";
import { useEditorToolsAndVectors } from "./design-editor/domains/use-editor-tools-and-vectors";

export default function DesignEditorRoute() {
  const { id } = useParams<{ id: string }>();
  useContainHorizontalOverscroll();
  return <DesignEditor key={id ?? "missing-design"} />;
}

function DesignEditor() {
  performance.mark("design-qa:editor-render-start");
  performance.mark("design-qa:render:editorCore");
  const editorCore = useEditorCore();
  performance.mark("design-qa:render:editorHistory");
  const editorHistory = useEditorHistory({ editorCore });
  performance.mark("design-qa:render:editorGenerationAndAccess");
  const editorGenerationAndAccess = useEditorGenerationAndAccess({
    editorCore,
    editorHistory,
  });
  performance.mark("design-qa:render:editorFilesAndSaving");
  const editorFilesAndSaving = useEditorFilesAndSaving({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
  });
  performance.mark("design-qa:render:editorActiveScreenAndGeometry");
  const editorActiveScreenAndGeometry = useEditorActiveScreenAndGeometry({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
  });
  performance.mark("design-qa:render:editorCanvasAndScreens");
  const editorCanvasAndScreens = useEditorCanvasAndScreens({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
  });
  performance.mark("design-qa:render:editorLiveEditsAndPresence");
  const editorLiveEditsAndPresence = useEditorLiveEditsAndPresence({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
  });
  performance.mark("design-qa:render:editorContentAndComponents");
  const editorContentAndComponents = useEditorContentAndComponents({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
  });
  // Built here, not in a provider component, because the card menu's handler
  // (inside `useEditorToolsAndVectors`) starts runs too.
  const reviewAgent = useReviewAgentRequests({
    designId: editorCore.id,
    enabled:
      editorGenerationAndAccess.canEditDesign &&
      editorCore.isSignedIn &&
      !editorCore.shellMode,
    surfaceActive: editorGenerationAndAccess.pinMode,
  });
  performance.mark("design-qa:render:editorToolsAndVectors");
  const editorToolsAndVectors = useEditorToolsAndVectors({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
    editorContentAndComponents,
    reviewAgent: reviewAgent.enabled ? reviewAgent : null,
  });
  performance.mark("design-qa:render:editorSelectionAndStyles");
  const editorSelectionAndStyles = useEditorSelectionAndStyles({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
    editorContentAndComponents,
    editorToolsAndVectors,
  });
  performance.mark("design-qa:render:editorScreenChangeHandlers");
  const editorScreenChangeHandlers = useEditorScreenChangeHandlers({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
    editorContentAndComponents,
    editorSelectionAndStyles,
  });
  performance.mark("design-qa:render:editorClipboard");
  const editorClipboard = useEditorClipboard({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
    editorContentAndComponents,
    editorToolsAndVectors,
    editorSelectionAndStyles,
    editorScreenChangeHandlers,
  });
  performance.mark("design-qa:render:editorLayoutAndStructure");
  const editorLayoutAndStructure = useEditorLayoutAndStructure({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
    editorContentAndComponents,
    editorToolsAndVectors,
    editorSelectionAndStyles,
    editorScreenChangeHandlers,
    editorClipboard,
  });
  performance.mark("design-qa:render:editorEditCommands");
  const editorEditCommands = useEditorEditCommands({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
    editorContentAndComponents,
    editorToolsAndVectors,
    editorSelectionAndStyles,
    editorScreenChangeHandlers,
    editorClipboard,
    editorLayoutAndStructure,
  });
  performance.mark("design-qa:render:editorExportAndHandoff");
  const editorExportAndHandoff = useEditorExportAndHandoff({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
    editorContentAndComponents,
    editorToolsAndVectors,
    editorSelectionAndStyles,
  });
  performance.mark("design-qa:render:editorModes");
  const editorModes = useEditorModes({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
    editorContentAndComponents,
    editorToolsAndVectors,
    editorLayoutAndStructure,
    editorEditCommands,
    editorExportAndHandoff,
    clearCodingHandoffError: () => {
      editorExportAndHandoff.clearCodingHandoffError();
      editorCore.setPendingVisualEditPublicationFailed(false);
    },
  });
  performance.mark("design-qa:render:editorLayerModels");
  const editorLayerModels = useEditorLayerModels({
    editorCore,
    editorHistory,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
    editorContentAndComponents,
    editorSelectionAndStyles,
  });
  performance.mark("design-qa:render:editorScreenInspector");
  const editorScreenInspector = useEditorScreenInspector({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
    editorContentAndComponents,
    editorToolsAndVectors,
    editorSelectionAndStyles,
    editorClipboard,
    editorEditCommands,
    editorLayerModels,
  });
  performance.mark("design-qa:render:editorLayerActions");
  const editorLayerActions = useEditorLayerActions({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
    editorContentAndComponents,
    editorToolsAndVectors,
    editorSelectionAndStyles,
    editorClipboard,
    editorLayoutAndStructure,
    editorEditCommands,
    editorLayerModels,
  });
  performance.mark("design-qa:render:editorSourceAndSync");
  const editorSourceAndSync = useEditorSourceAndSync({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
    editorContentAndComponents,
    editorToolsAndVectors,
    editorSelectionAndStyles,
    editorClipboard,
    editorLayoutAndStructure,
    editorEditCommands,
    editorModes,
    editorExportAndHandoff,
    editorLayerModels,
    editorScreenInspector,
    editorLayerActions,
  });
  performance.mark("design-qa:render:editorScreenRendering");
  const editorScreenRendering = useEditorScreenRendering({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
    editorContentAndComponents,
    editorToolsAndVectors,
    editorSelectionAndStyles,
    editorScreenChangeHandlers,
    editorClipboard,
    editorLayoutAndStructure,
    editorEditCommands,
    editorModes,
    editorExportAndHandoff,
    editorLayerModels,
    editorLayerActions,
    editorSourceAndSync,
  });
  useDesignAgentSelect(
    editorCore.id,
    editorGenerationAndAccess.design?.title,
    editorFilesAndSaving.files,
  );
  performance.mark("design-qa:editor-view-start");
  const view = renderDesignEditorView({
    editorCore,
    editorHistory,
    editorGenerationAndAccess,
    editorFilesAndSaving,
    editorActiveScreenAndGeometry,
    editorCanvasAndScreens,
    editorLiveEditsAndPresence,
    editorContentAndComponents,
    editorToolsAndVectors,
    editorSelectionAndStyles,
    editorScreenChangeHandlers,
    editorClipboard,
    editorLayoutAndStructure,
    editorEditCommands,
    editorModes,
    editorExportAndHandoff,
    editorLayerModels,
    editorScreenInspector,
    editorLayerActions,
    editorSourceAndSync,
    editorScreenRendering,
  });
  performance.mark("design-qa:editor-view-end");
  return (
    <DesignStylesheetsContext.Provider
      value={designStylesheetsKey(editorFilesAndSaving.files)}
    >
      <AgentChatContextBookkeeping
        enabled={editorCore.isSignedIn}
        presentRef={editorToolsAndVectors.composerContextHasOurKeyRef}
      />
      <ReviewAgentProvider
        controller={reviewAgent.enabled ? reviewAgent : null}
      >
        {view}
      </ReviewAgentProvider>
    </DesignStylesheetsContext.Provider>
  );
}
