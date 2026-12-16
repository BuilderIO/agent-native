import { beforeAll, vi } from "vitest";

vi.mock("@agent-native/core/client/analytics", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/client/analytics")
  >()),
  configureTracking: vi.fn(),
}));

beforeAll(async () => {
  if (typeof document === "undefined" || typeof indexedDB !== "undefined")
    return;
  try {
    const { preloadComposeRichBody } =
      await import("./components/compose/DeferredComposeRichBody");
    await preloadComposeRichBody();
  } catch (error) {
    console.warn("Mail compose rich-body preload failed", error);
  }
});
