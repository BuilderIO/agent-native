import { vi } from "vitest";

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
        value === null &&
        options?.keepalive === true &&
        options.requestSource === tab &&
        (key === "content-selection" || key === `content-selection:${tab}`)
      )
        return null;
      return hooks.setClientAppState(...args);
    },
  };
});
