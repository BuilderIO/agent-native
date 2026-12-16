import { describe, expect, it } from "vitest";

import { isWellFormedShareToken } from "../../shared/shared-conversation.js";
import {
  hashShareToken,
  newShareToken,
  openShareToken,
  sealShareToken,
} from "./shared-conversation-token.js";

describe("shared conversation tokens", () => {
  it("mints a well-formed token that is not stored as its own hash", () => {
    const token = newShareToken();
    expect(isWellFormedShareToken(token)).toBe(true);
    expect(hashShareToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashShareToken(token)).not.toContain(token);
    expect(hashShareToken(token)).toBe(hashShareToken(token));
    expect(hashShareToken(token)).not.toBe(hashShareToken(newShareToken()));
  });

  it("seals a token so the owner can read it back while the stored copy is not the token", () => {
    const token = newShareToken();
    const sealed = sealShareToken(token);
    expect(sealed.tokenHash).toBe(hashShareToken(token));
    expect(sealed.encryptedToken).not.toContain(token);
    expect(openShareToken(sealed.encryptedToken)).toBe(token);
  });
});
