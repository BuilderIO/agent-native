import { IconButton } from "@agent-native/toolkit/ui/base-ui/button";
import {
  Drawer,
  DrawerPopup,
  DrawerTitle,
  DrawerTrigger,
} from "@agent-native/toolkit/ui/base-ui/drawer";
import { IconAdjustmentsHorizontal } from "@tabler/icons-react";
import type { ReactNode } from "react";

import { EditPanel } from "@/components/design/EditPanel";

import type { EditorContentAndComponents } from "../domains/use-editor-content-and-components";
import type { EditorCore } from "../domains/use-editor-core";
import type { EditorHistory } from "../domains/use-editor-history";
import type { EditorLiveEditsAndPresence } from "../domains/use-editor-live-edits-and-presence";

/**
 * The docked layout's inspector on a phone. Minimal UI floats the inspector
 * panel at every width, so it never opens this sheet.
 */
export function renderMobileInspectorSheet({
  editorCore,
  editorHistory,
  editorLiveEditsAndPresence,
  editorContentAndComponents,
  editPanelProps,
}: {
  editorCore: EditorCore;
  editorHistory: EditorHistory;
  editorLiveEditsAndPresence: EditorLiveEditsAndPresence;
  editorContentAndComponents: EditorContentAndComponents;
  editPanelProps: Omit<
    import("react").ComponentProps<typeof EditPanel>,
    "width"
  >;
}) {
  const { hostOwnsChrome, mode, t } = editorCore;
  const { isMobileViewport, minimalUi } = editorHistory;
  const { initialGenerationChromeLimited } = editorLiveEditsAndPresence;
  const { uiHidden } = editorContentAndComponents;

  return (
    <>
      {isMobileViewport &&
      !hostOwnsChrome &&
      !minimalUi &&
      !uiHidden &&
      !initialGenerationChromeLimited &&
      mode === "edit" &&
      !editPanelProps.readOnly ? (
        <Drawer side="right">
          <DrawerTrigger
            render={
              <IconButton
                type="button"
                variant="soft"
                color="gray"
                radius="full"
                className="fixed right-3 top-14 z-[75] md:hidden"
                aria-label={t("editPanel.properties")}
              />
            }
          >
            <IconAdjustmentsHorizontal />
          </DrawerTrigger>
          <DrawerPopup
            aria-describedby={undefined}
            className="w-[min(92vw,360px)] overflow-hidden p-0 md:hidden"
          >
            <DrawerTitle className="sr-only">
              {t("editPanel.properties")}
            </DrawerTitle>
            <div className="h-full min-h-0 pt-8">
              <EditPanel {...editPanelProps} width={320} />
            </div>
          </DrawerPopup>
        </Drawer>
      ) : null}
    </>
  );
}

export function MobileCommentsSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <Drawer
      side="right"
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DrawerPopup className="w-[min(92vw,360px)] overflow-hidden p-0 md:hidden">
        <DrawerTitle className="sr-only">{title}</DrawerTitle>
        <div className="flex h-full min-h-0 flex-col pt-8">{children}</div>
      </DrawerPopup>
    </Drawer>
  );
}
