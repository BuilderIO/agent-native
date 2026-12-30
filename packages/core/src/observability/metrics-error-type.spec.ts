import { afterEach, describe, expect, it } from "vitest";

import { recordGenAiChat } from "./metrics.js";
import {
  type ObservabilityProvider,
  registerObservabilityProvider,
} from "./otel-provider.js";

function createTestMeterProvider(): NonNullable<
  ObservabilityProvider["meterProvider"]
> & { recorded: Array<{ attributes?: Record<string, string | number> }> } {
  const recorded: Array<{ attributes?: Record<string, string | number> }> = [];
  const meter = {
    createHistogram() {
      return {
        record: (
          _value: number,
          attributes?: Record<string, string | number>,
        ) => recorded.push({ attributes }),
      };
    },
    createCounter() {
      return {
        add: (_value: number, attributes?: Record<string, string | number>) =>
          recorded.push({ attributes }),
      };
    },
  };
  return { recorded, getMeter: () => meter };
}

describe("model-call error.type labels", () => {
  let unregister: (() => void) | undefined;

  afterEach(() => {
    unregister?.();
    unregister = undefined;
  });

  it("recognizes the exact verification-required code and bounds near misses", () => {
    const meterProvider = createTestMeterProvider();
    unregister = registerObservabilityProvider({ meterProvider });

    for (const errorCode of [
      "email_verification_required",
      "email_verification_required_v2",
    ]) {
      recordGenAiChat({
        requestModel: "claude-test",
        supportedModels: ["claude-test"],
        durationMs: 10,
        failed: true,
        errorCode,
      });
    }

    expect(
      meterProvider.recorded.map((entry) => entry.attributes?.["error.type"]),
    ).toEqual(["email_verification_required", "_OTHER"]);
  });
});
