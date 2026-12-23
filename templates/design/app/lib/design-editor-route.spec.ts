import * as apiPath from "@agent-native/core/client/api-path";
import * as routeChunkRecovery from "@agent-native/core/client/route-chunk-recovery";
import type { NavigateFunction } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  designEditorRoute,
  hasExplicitOverviewZoomCommand,
  isDesignEditorRoute,
  isPersistedDesignEditorRoute,
  openDesignPath,
} from "./design-editor-route";

describe("design editor routes", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ["/design/design_1", { designId: "design_1", surface: "design" }],
    ["/visual-edit/design_1", { designId: "design_1", surface: "visual-edit" }],
    [
      "/visual-edit/design%20one",
      { designId: "design one", surface: "visual-edit" },
    ],
  ])("classifies %s", (pathname, expected) => {
    expect(designEditorRoute(pathname)).toEqual(expected);
    expect(isDesignEditorRoute(pathname)).toBe(true);
    expect(isPersistedDesignEditorRoute(pathname)).toBe(true);
  });

  it("keeps the Builder host shell out of persisted editor state", () => {
    expect(isDesignEditorRoute("/visual-edit/shell")).toBe(true);
    expect(isPersistedDesignEditorRoute("/visual-edit/shell")).toBe(false);
  });

  it.each(["editorView=overview&zoom=50", "view=overview&zoom=50"])(
    "recognizes an explicit overview zoom from %s",
    (query) => {
      expect(hasExplicitOverviewZoomCommand(new URLSearchParams(query))).toBe(
        true,
      );
    },
  );

  it.each([
    "editorView=overview",
    "editorView=single&zoom=50",
    "editorView=single&view=overview&zoom=50",
    "editorView=overview&zoom=invalid",
  ])("rejects a non-explicit overview zoom from %s", (query) => {
    expect(hasExplicitOverviewZoomCommand(new URLSearchParams(query))).toBe(
      false,
    );
  });

  it.each([
    "/design",
    "/visual-edit",
    "/visual-editing/design_1",
    "/visual-edit/%",
    "/",
  ])("does not classify %s as an editor route", (pathname) => {
    expect(designEditorRoute(pathname)).toBeNull();
    expect(isDesignEditorRoute(pathname)).toBe(false);
    expect(isPersistedDesignEditorRoute(pathname)).toBe(false);
  });

  it("remembers the resolved appPath for chunk recovery before calling navigate", () => {
    const events: string[] = [];
    const appPathSpy = vi
      .spyOn(apiPath, "appPath")
      .mockImplementation((path) => `/apps/design${path}`);
    const rememberSpy = vi
      .spyOn(routeChunkRecovery, "rememberRouteChunkRecoveryNavigation")
      .mockImplementation((href) => {
        events.push(`remember:${href}`);
      });
    const navigate = vi.fn((to: string) => {
      events.push(`navigate:${to}`);
    }) as unknown as NavigateFunction;

    openDesignPath(navigate, "/design/abc123");

    expect(appPathSpy).toHaveBeenCalledWith("/design/abc123");
    expect(rememberSpy).toHaveBeenCalledWith("/apps/design/design/abc123");
    expect(navigate).toHaveBeenCalledWith("/design/abc123");
    expect(events).toEqual([
      "remember:/apps/design/design/abc123",
      "navigate:/design/abc123",
    ]);
  });

  it("forwards navigate options when provided", () => {
    vi.spyOn(apiPath, "appPath").mockImplementation((path) => path);
    const rememberSpy = vi
      .spyOn(routeChunkRecovery, "rememberRouteChunkRecoveryNavigation")
      .mockImplementation(() => {});
    const navigate = vi.fn() as unknown as NavigateFunction;

    openDesignPath(navigate, "/design/abc123", { replace: true });

    expect(rememberSpy).toHaveBeenCalledWith("/design/abc123");
    expect(navigate).toHaveBeenCalledWith("/design/abc123", { replace: true });
  });
});
