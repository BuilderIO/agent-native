import { onTestFinished, vi } from "vitest";

// Editing can also publish a selection before the editor clears it on unmount.
let selectionDocument: string | undefined;

export function mockSelectionSync(documentId: string) {
  selectionDocument = documentId;
  onTestFinished(() => {
    selectionDocument = undefined;
  });
}

vi.mock("@agent-native/core/client/hooks", async (importOriginal) => {
  const hooks =
    await importOriginal<typeof import("@agent-native/core/client/hooks")>();
  return {
    ...hooks,
    setClientAppState: async (
      ...args: Parameters<typeof hooks.setClientAppState>
    ) => {
      const [key, value, options] = args;
      const tab = hooks.getBrowserTabId();
      if (
        options?.keepalive === true &&
        options.requestSource === tab &&
        (key === "content-selection" || key === `content-selection:${tab}`) &&
        (value === null ||
          (selectionDocument !== undefined &&
            typeof value === "object" &&
            "documentId" in value &&
            value.documentId === selectionDocument &&
            "collapsed" in value &&
            typeof value.collapsed === "boolean"))
      )
        return null;
      return hooks.setClientAppState(...args);
    },
  };
});
