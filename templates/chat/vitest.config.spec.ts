import baseConfig from "@agent-native/core/vitest-config";
import { describe, expect, it } from "vitest";

import vitestConfig from "./vitest.config";

describe("Chat Vitest config", () => {
  it("does not load the production Vite plugin stack", () => {
    expect(vitestConfig.plugins).toEqual(baseConfig.plugins);
    expect(vitestConfig.plugins).toContainEqual(
      expect.objectContaining({ name: "agent-native-bounded-task-source" }),
    );
    expect(vitestConfig.test?.server?.deps?.inline).toEqual([
      /@agent-native\//,
    ]);
  });
});
