import {
  useLayoutEffect,
  useRef,
  type ReactElement,
  type ReactNode,
} from "react";

import { SidebarResizeHandle } from "@/components/design/editor/SidebarResizeHandle";
import { EditPanel } from "@/components/design/EditPanel";

import type { EditorContentAndComponents } from "../domains/use-editor-content-and-components";
import type { EditorCore } from "../domains/use-editor-core";
import type { EditorHistory } from "../domains/use-editor-history";
import {
  DEFAULT_INSPECTOR_WIDTH,
  INSPECTOR_MAX_WIDTH,
  INSPECTOR_MIN_WIDTH,
  snapInspectorDragWidth,
} from "../inspector-width";
import { rightInspectorPanelClassName } from "../minimal-inspector";
import { InteractActionsIsland } from "./interact-actions-island";

export function renderRightRail({
  editorCore,
  editorHistory,
  editorContentAndComponents,
  projectTitleControl,
  projectMenu,
  minimalUiToggle,
  minimalPageSwitcher,
  rightSidebarActions,
  urlScreenBar,
  rightSidebarVisible,
  floatingHeadAllowed,
  leftDrawerCoversCanvas,
  leftInset,
  reviewUnreadCount,
  editPanelProps,
}: {
  editorCore: EditorCore;
  editorHistory: EditorHistory;
  editorContentAndComponents: EditorContentAndComponents;
  projectTitleControl: ReactElement;
  projectMenu: ReactElement | null;
  minimalUiToggle: ReactElement | null;
  minimalPageSwitcher: ReactElement | null;
  rightSidebarActions: ReactElement;
  urlScreenBar: ReactElement | null;
  rightSidebarVisible: boolean;
  floatingHeadAllowed: boolean;
  leftDrawerCoversCanvas: boolean;
  leftInset: number;
  reviewUnreadCount: number;
  editPanelProps: Omit<
    import("react").ComponentProps<typeof EditPanel>,
    "width"
  >;
}) {
  const { t, mode, hostOwnsChrome } = editorCore;
  const {
    rightSidebarContentRef,
    minimalUi,
    rightSidebarWidth,
    setRightSidebarWidth,
    startSidebarResize,
    setFloatingTopChromeHeight,
  } = editorHistory;
  const { uiHidden } = editorContentAndComponents;
  const floatingHeadVisible =
    floatingHeadAllowed &&
    !minimalUi &&
    !rightSidebarVisible &&
    !hostOwnsChrome &&
    !uiHidden &&
    !leftDrawerCoversCanvas;
  const floatingBarVisible =
    urlScreenBar !== null && !minimalUi && !leftDrawerCoversCanvas;
  const floatingActions =
    mode === "interact" ? (
      <InteractActionsIsland
        label={t("designEditor.columnHead.shareAndPeople")}
        unreadLabel={t("designEditor.columnHead.unreadComments")}
        hasUnreadComments={reviewUnreadCount > 0}
      >
        {rightSidebarActions}
      </InteractActionsIsland>
    ) : (
      rightSidebarActions
    );

  return (
    <>
      {rightSidebarVisible ? (
        <div
          ref={rightSidebarContentRef}
          data-design-chrome-region="right-panel"
          className={rightInspectorPanelClassName(minimalUi)}
          style={{ width: rightSidebarWidth }}
        >
          {minimalUi ? null : (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 start-0 z-[1] w-px bg-line-subtle"
            />
          )}
          <SidebarResizeHandle
            edge="start"
            label={t("designEditor.columnHead.resizeInspector")}
            width={rightSidebarWidth}
            minWidth={INSPECTOR_MIN_WIDTH}
            maxWidth={INSPECTOR_MAX_WIDTH}
            onPointerDown={(event) => startSidebarResize("right", event)}
            onWidthChange={(width) =>
              setRightSidebarWidth(snapInspectorDragWidth(width))
            }
            onReset={() => setRightSidebarWidth(DEFAULT_INSPECTOR_WIDTH)}
          />
          {rightSidebarActions}
          {mode === "edit" ? (
            <div className="min-h-0 flex-1">
              <EditPanel {...editPanelProps} width={rightSidebarWidth} />
            </div>
          ) : (
            <div className="min-h-0 flex-1" />
          )}
        </div>
      ) : null}

      {floatingBarVisible || floatingHeadVisible ? (
        <FloatingTopChrome
          left={leftInset}
          right={rightSidebarVisible ? rightSidebarWidth : 0}
          onHeightChange={setFloatingTopChromeHeight}
        >
          {floatingBarVisible ? (
            <div
              data-design-url-screen-slot
              className="pointer-events-none flex min-w-0 flex-1 justify-center"
            >
              {urlScreenBar}
            </div>
          ) : (
            <div aria-hidden="true" className="flex-1" />
          )}
          {floatingHeadVisible ? (
            <div
              data-design-floating-right-head
              className="pointer-events-auto min-w-0 max-w-[680px] shrink overflow-hidden rounded-popup border border-line bg-surface-raised shadow-elevation-4"
            >
              {floatingActions}
            </div>
          ) : null}
        </FloatingTopChrome>
      ) : null}

      {minimalUi && !hostOwnsChrome ? (
        <div
          data-design-minimal-ui
          className="pointer-events-none absolute inset-x-0 top-0 z-[90]"
        >
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,auto)] items-start gap-3 px-3 pt-3">
            <div
              data-design-minimal-bar="left"
              className="pointer-events-auto flex min-h-10 min-w-0 max-w-full items-center md:justify-self-start overflow-hidden rounded-popup border border-line bg-surface-raised p-1 shadow-elevation-4"
            >
              {projectMenu}
              <div className="flex min-w-0 flex-1 flex-col items-start px-1">
                {projectTitleControl}
                {minimalPageSwitcher}
              </div>
              {minimalUiToggle}
            </div>
            {!rightSidebarVisible || uiHidden ? (
              <div
                data-design-minimal-bar="right"
                className="pointer-events-auto min-w-0 max-w-full overflow-hidden rounded-popup border border-line bg-surface-raised shadow-elevation-4 md:max-w-[680px]"
              >
                {floatingActions}
              </div>
            ) : (
              <div aria-hidden="true" style={{ width: rightSidebarWidth }} />
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}

function FloatingTopChrome({
  left,
  right,
  onHeightChange,
  children,
}: {
  left: number;
  right: number;
  onHeightChange: (height: number) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const report = () => onHeightChange(Math.ceil(element.offsetHeight));
    report();
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(report);
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      onHeightChange(0);
    };
  }, [onHeightChange]);
  return (
    <div
      ref={ref}
      data-design-floating-top
      className="pointer-events-none absolute top-0 z-[90] flex items-start gap-3 px-3 pt-3"
      style={{ left, right }}
    >
      {children}
    </div>
  );
}
