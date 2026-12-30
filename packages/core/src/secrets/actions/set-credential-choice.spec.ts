import { beforeEach, expect, it, vi } from "vitest";

const writeCredentialChoice = vi.hoisted(() => vi.fn());
const holdsPersonalCredential = vi.hoisted(() => vi.fn());

vi.mock("../../server/credential-read-order.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../server/credential-read-order.js")
  >()),
  writeCredentialChoice,
  holdsPersonalCredential,
}));

import setCredentialChoice from "./set-credential-choice.js";

beforeEach(() => {
  writeCredentialChoice.mockReset();
  writeCredentialChoice.mockResolvedValue(undefined);
  holdsPersonalCredential.mockReset();
  holdsPersonalCredential.mockResolvedValue(true);
});

it("records the caller's choice in their active organization", async () => {
  await expect(
    setCredentialChoice.run({ key: "OPENAI_API_KEY", use: "shared" }, {
      userEmail: " Alice@Example.test ",
      orgId: " org-1 ",
    } as never),
  ).resolves.toEqual({ key: "OPENAI_API_KEY", use: "shared" });
  expect(writeCredentialChoice).toHaveBeenCalledWith({
    email: "Alice@Example.test",
    orgId: "org-1",
    key: "OPENAI_API_KEY",
    use: "shared",
  });
});

it("reports a Builder.io key under the connection's one choice", async () => {
  await expect(
    setCredentialChoice.run({ key: "BUILDER_PRIVATE_KEY", use: "personal" }, {
      userEmail: "alice@example.test",
      orgId: "org-1",
    } as never),
  ).resolves.toEqual({ key: "builder", use: "personal" });
});

it("refuses a caller without a sign-in or an organization", async () => {
  await expect(
    setCredentialChoice.run({ key: "OPENAI_API_KEY", use: "shared" }, {
      orgId: "org-1",
    } as never),
  ).rejects.toMatchObject({ statusCode: 401 });
  await expect(
    setCredentialChoice.run({ key: "OPENAI_API_KEY", use: "shared" }, {
      userEmail: "alice@example.test",
      orgId: " ",
    } as never),
  ).rejects.toMatchObject({ statusCode: 400 });
  expect(writeCredentialChoice).not.toHaveBeenCalled();
});

it("refuses a key the caller did not save themselves", async () => {
  holdsPersonalCredential.mockResolvedValue(false);
  await expect(
    setCredentialChoice.run({ key: "openai_api_key", use: "shared" }, {
      userEmail: "alice@example.test",
      orgId: "org-1",
    } as never),
  ).rejects.toMatchObject({ statusCode: 400 });
  expect(holdsPersonalCredential).toHaveBeenCalledWith(
    "alice@example.test",
    "openai_api_key",
  );
  expect(writeCredentialChoice).not.toHaveBeenCalled();
});

it("stays in the signed-in app, off MCP", () => {
  expect(setCredentialChoice.requiresSignedInBrowser).toBe(true);
  expect(setCredentialChoice.mcpTool).toBe(false);
});

it("tells an agent where to find the key name to pass", () => {
  expect(setCredentialChoice.tool.description).toContain(
    "Pass a stored key name from list-api-keys, which also lists model providers' keys",
  );
});
