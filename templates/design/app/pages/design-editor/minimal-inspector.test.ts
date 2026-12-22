// oracle-change: Motion timeline removed from Design; its specs and assertions are deleted with the feature
import { describe, expect, it } from "vitest";

import {
  hasMinimalInspectorSelection,
  isCommentsPanelShown,
  isRightInspectorVisible,
  rightInspectorCanvasInset,
} from "./minimal-inspector";

describe("rightInspectorCanvasInset", () => {
  it("reserves the panel width for a visible docked inspector", () => {
    expect(
      rightInspectorCanvasInset({
        visible: true,
        width: 240,
        minimalUi: false,
      }),
    ).toBe(240);
  });

  it("reserves nothing when the inspector is hidden", () => {
    expect(
      rightInspectorCanvasInset({
        visible: false,
        width: 240,
        minimalUi: false,
      }),
    ).toBe(0);
  });

  it("reserves nothing for the minimal-UI inspector, so a selection never refits the screen", () => {
    expect(
      rightInspectorCanvasInset({
        visible: true,
        width: 240,
        minimalUi: true,
      }),
    ).toBe(0);
  });
});

describe("isRightInspectorVisible", () => {
  const docked = {
    hostOwnsChrome: false,
    isMobileViewport: false,
    uiHidden: false,
    initialGenerationChromeLimited: false,
    responsiveInteractActive: false,
    minimalUi: false,
    minimalInspectorHasSelection: false,
  };

  it("shows in Design", () => {
    expect(isRightInspectorVisible(docked)).toBe(true);
  });

  // oracle-change: with no top bar the right column head carries Comments and Share, so mode and edit access no longer decide whether the column shows
  it("is hidden in Interact", () => {
    expect(
      isRightInspectorVisible({
        ...docked,
        responsiveInteractActive: true,
      }),
    ).toBe(false);
  });

  it("stays hidden when the host owns the chrome, on a phone, and with the UI hidden", () => {
    expect(isRightInspectorVisible({ ...docked, hostOwnsChrome: true })).toBe(
      false,
    );
    expect(isRightInspectorVisible({ ...docked, isMobileViewport: true })).toBe(
      false,
    );
    expect(isRightInspectorVisible({ ...docked, uiHidden: true })).toBe(false);
    expect(
      isRightInspectorVisible({
        ...docked,
        initialGenerationChromeLimited: true,
      }),
    ).toBe(false);
  });

  it("opens in minimal UI only for a selection", () => {
    expect(isRightInspectorVisible({ ...docked, minimalUi: true })).toBe(false);
    expect(
      isRightInspectorVisible({
        ...docked,
        minimalUi: true,
        minimalInspectorHasSelection: true,
      }),
    ).toBe(true);
  });

  // oracle-change: minimal UI docks the inspector like the full layout, so a phone hands it to the sheet too.
  it("hands the minimal-UI inspector to the sheet on a phone", () => {
    expect(
      isRightInspectorVisible({
        ...docked,
        isMobileViewport: true,
        minimalUi: true,
        minimalInspectorHasSelection: true,
      }),
    ).toBe(false);
  });
});

describe("isCommentsPanelShown", () => {
  const shell = {
    hostOwnsChrome: false,
    isMobileViewport: false,
    uiHidden: false,
    initialGenerationChromeLimited: false,
    minimalUi: false,
    commentsPanelOpen: true,
    commentsAvailable: true,
  };

  // oracle-change: Comments is a popover from the header button, so open comments no longer force the right column up in Interact or minimal UI.
  it("does not keep the right column up in Interact or minimal UI with nothing selected", () => {
    expect(isCommentsPanelShown(shell)).toBe(true);
    expect(isCommentsPanelShown({ ...shell, minimalUi: true })).toBe(true);
    expect(
      isRightInspectorVisible({
        ...shell,
        responsiveInteractActive: true,
        minimalInspectorHasSelection: false,
      }),
    ).toBe(false);
    expect(
      isRightInspectorVisible({
        ...shell,
        minimalUi: true,
        responsiveInteractActive: false,
        minimalInspectorHasSelection: false,
      }),
    ).toBe(false);
  });

  it("is false where the right column cannot render", () => {
    expect(isCommentsPanelShown({ ...shell, commentsPanelOpen: false })).toBe(
      false,
    );
    expect(isCommentsPanelShown({ ...shell, commentsAvailable: false })).toBe(
      false,
    );
    expect(isCommentsPanelShown({ ...shell, hostOwnsChrome: true })).toBe(
      false,
    );
    expect(isCommentsPanelShown({ ...shell, uiHidden: true })).toBe(false);
    expect(isCommentsPanelShown({ ...shell, isMobileViewport: true })).toBe(
      false,
    );
  });
});

describe("hasMinimalInspectorSelection", () => {
  it("is false when nothing is selected", () => {
    expect(
      hasMinimalInspectorSelection({
        selectedElement: null,
        selectedLayerIds: [],
        selectedScreenGeometry: null,
      }),
    ).toBe(false);
  });

  it("is true for an element selection", () => {
    expect(
      hasMinimalInspectorSelection({
        selectedElement: { selector: "#hero" },
        selectedLayerIds: [],
        selectedScreenGeometry: null,
      }),
    ).toBe(true);
  });

  it("is true for layer ids without an element info payload", () => {
    expect(
      hasMinimalInspectorSelection({
        selectedElement: null,
        selectedLayerIds: ["layer-1"],
        selectedScreenGeometry: null,
      }),
    ).toBe(true);
  });

  it("is true for a selected screen/frame", () => {
    expect(
      hasMinimalInspectorSelection({
        selectedElement: null,
        selectedLayerIds: [],
        selectedScreenGeometry: { id: "screen-1", width: 1440, height: 900 },
      }),
    ).toBe(true);
  });
});
