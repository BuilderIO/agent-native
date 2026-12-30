import { expect, it, vi } from "vitest";

import { recordAgentRun } from "./metrics.js";
import { registerObservabilityProvider } from "./otel-provider.js";

it("emits bounded terminal error types only on failed agent runs", () => {
  const add = vi.fn();
  const unregister = registerObservabilityProvider({
    meterProvider: {
      getMeter: () => ({
        createHistogram: () => ({ record: vi.fn() }),
        createCounter: (name: string) => ({
          add: name === "agent_native.agent.runs" ? add : vi.fn(),
        }),
      }),
    },
  });
  try {
    for (const errorCode of [
      "http_429",
      "provider_network_error",
      "untrusted detail",
    ]) {
      recordAgentRun({
        status: "errored",
        terminalReason: "error:" + errorCode,
        errorCode,
      });
    }
    recordAgentRun({ status: "errored", terminalReason: "error" });
    recordAgentRun({
      status: "completed",
      terminalReason: "done",
      errorCode: "http_429",
    });

    const failed = (type: string) => [
      1,
      { status: "errored", terminal_reason: "error", "error.type": type },
    ];
    expect(add.mock.calls).toEqual([
      failed("http_429"),
      failed("provider_error"),
      failed("_OTHER"),
      failed("_OTHER"),
      [1, { status: "completed", terminal_reason: "done" }],
    ]);
  } finally {
    unregister();
  }
});
