import { describe, expect, it } from "vitest";

import { SIGN_IN_METHOD_ENV_VARS } from "./sign-in-methods.js";

describe("SIGN_IN_METHOD_ENV_VARS", () => {
  it("maps each social sign-in method to its deployment env vars", () => {
    expect(SIGN_IN_METHOD_ENV_VARS).toEqual({
      google: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
      github: ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"],
      chatgpt: ["OPENAI_CLIENT_ID", "OPENAI_CLIENT_SECRET"],
    });
  });
});
