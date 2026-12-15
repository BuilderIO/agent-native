import { describe, expect, it } from "vitest";

import { isValidDelegatedMcpCredentialIssuedAt } from "./credential-issued-at.js";

describe("isValidDelegatedMcpCredentialIssuedAt", () => {
  const nowMs = 1_750_000_000_000;

  it("accepts a safe positive integer at or before now + 1000ms and tokenIatMs + 1000ms", () => {
    expect(
      isValidDelegatedMcpCredentialIssuedAt({
        issuedAtMs: nowMs - 60_000,
        tokenIatMs: nowMs - 1_000,
        nowMs,
      }),
    ).toBe(true);
    expect(
      isValidDelegatedMcpCredentialIssuedAt({
        issuedAtMs: nowMs + 1000,
        tokenIatMs: nowMs,
        nowMs,
      }),
    ).toBe(true);
    expect(
      isValidDelegatedMcpCredentialIssuedAt({
        issuedAtMs: 1,
        nowMs,
      }),
    ).toBe(true);
  });

  it("rejects non-numbers, floats, zero, negative, and unsafe integers", () => {
    for (const issuedAtMs of [
      undefined,
      null,
      "123",
      NaN,
      Infinity,
      0,
      -1,
      1.5,
      Number.MAX_SAFE_INTEGER + 1,
    ]) {
      expect(isValidDelegatedMcpCredentialIssuedAt({ issuedAtMs, nowMs })).toBe(
        false,
      );
    }
  });

  it("rejects future issue times beyond the 1000ms skew window", () => {
    expect(
      isValidDelegatedMcpCredentialIssuedAt({
        issuedAtMs: nowMs + 1001,
        nowMs,
      }),
    ).toBe(false);
    expect(
      isValidDelegatedMcpCredentialIssuedAt({
        issuedAtMs: nowMs - 5_000,
        tokenIatMs: nowMs - 6_001,
        nowMs,
      }),
    ).toBe(false);
  });

  it("rejects non-finite tokenIatMs when provided", () => {
    for (const tokenIatMs of [NaN, Infinity, "123", null]) {
      expect(
        isValidDelegatedMcpCredentialIssuedAt({
          issuedAtMs: nowMs - 10_000,
          tokenIatMs,
          nowMs,
        }),
      ).toBe(false);
    }
  });
});
