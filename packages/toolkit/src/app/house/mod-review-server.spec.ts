import { afterEach, expect, it, vi } from "vitest";

import { reviewModSubmission } from "./mod-review-server.js";

vi.mock("@agent-native/core/action", () => ({
  withoutWriteObservation: (run: () => unknown) => run(),
}));

vi.mock("@agent-native/core/server", () => ({
  readDeployCredentialEnv: () => "fixture-review-credential",
}));

const submission = {
  title: "Follow-up Flag",
  description: "",
  intent: "Flag a conversation for later.",
  manifest: {},
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each([
  { content: { decision: "pass", reasons: [] }, verdict: "pass" },
  {
    content: { decision: "reject", reasons: ["Permission mismatch"] },
    verdict: "reject",
  },
])(
  "records provider usage for a $verdict verdict",
  async ({ content, verdict }) => {
    vi.stubGlobal("fetch", async () =>
      Response.json({
        id: "chatcmpl-fixture",
        model: "gpt-6-luna-fixture",
        usage: { prompt_tokens: 150, completion_tokens: 40, total_tokens: 190 },
        choices: [
          {
            finish_reason: "stop",
            message: { content: JSON.stringify(content) },
          },
        ],
      }),
    );
    const log = vi.spyOn(console, "info").mockImplementation(() => {});

    expect(await reviewModSubmission(submission)).toEqual(content);
    expect(log).toHaveBeenCalledExactlyOnceWith({
      event: "mod_review_receipt",
      reviewId: "chatcmpl-fixture",
      model: "gpt-6-luna-fixture",
      inputTokens: 150,
      outputTokens: 40,
      totalTokens: 190,
      verdict,
    });
  },
);

it("keeps the verdict when the provider omits optional usage", async () => {
  vi.stubGlobal("fetch", async () =>
    Response.json({
      id: "chatcmpl-fixture",
      model: "gpt-6-luna-fixture",
      choices: [
        {
          finish_reason: "stop",
          message: { content: '{"decision":"pass","reasons":[]}' },
        },
      ],
    }),
  );
  const log = vi.spyOn(console, "info").mockImplementation(() => {});

  expect(await reviewModSubmission(submission)).toEqual({
    decision: "pass",
    reasons: [],
  });
  expect(log).not.toHaveBeenCalled();
});
