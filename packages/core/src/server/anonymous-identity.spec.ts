import { describe, expect, it } from "vitest";

import {
  isAnonymousPublicViewerEmail,
  isAnonymousWaitlistSessionEmail,
} from "./anonymous-identity.js";

const UUID = "0f8fad5b-d9cb-469f-a165-70867728950e";

describe("isAnonymousWaitlistSessionEmail", () => {
  it("matches anon- sessions on agent-native.com, ignoring case and spaces", () => {
    expect(isAnonymousWaitlistSessionEmail("anon-1234@agent-native.com")).toBe(
      true,
    );
    expect(
      isAnonymousWaitlistSessionEmail("  ANON-1234@Agent-Native.com "),
    ).toBe(true);
  });

  it("rejects everything else", () => {
    expect(isAnonymousWaitlistSessionEmail(undefined)).toBe(false);
    expect(isAnonymousWaitlistSessionEmail(null)).toBe(false);
    expect(isAnonymousWaitlistSessionEmail("")).toBe(false);
    expect(isAnonymousWaitlistSessionEmail("anon-1234@example.com")).toBe(
      false,
    );
    expect(isAnonymousWaitlistSessionEmail("ada@agent-native.com")).toBe(false);
  });
});

describe("isAnonymousPublicViewerEmail", () => {
  it("matches public viewer and guest author cookie identities", () => {
    expect(
      isAnonymousPublicViewerEmail(`public-${UUID}@agent-native.local`),
    ).toBe(true);
    expect(
      isAnonymousPublicViewerEmail(`guest-${UUID}@agent-native.guest`),
    ).toBe(true);
    expect(
      isAnonymousPublicViewerEmail(
        ` PUBLIC-${UUID.toUpperCase()}@agent-native.local `,
      ),
    ).toBe(true);
  });

  it("rejects other identities on the same domains and partial matches", () => {
    expect(isAnonymousPublicViewerEmail(undefined)).toBe(false);
    expect(isAnonymousPublicViewerEmail(null)).toBe(false);
    expect(isAnonymousPublicViewerEmail("")).toBe(false);
    expect(isAnonymousPublicViewerEmail("local@agent-native.local")).toBe(
      false,
    );
    expect(
      isAnonymousPublicViewerEmail("public-short@agent-native.local"),
    ).toBe(false);
    expect(
      isAnonymousPublicViewerEmail(`public-${UUID}@agent-native.guest`),
    ).toBe(false);
    expect(
      isAnonymousPublicViewerEmail(`guest-${UUID}@agent-native.local`),
    ).toBe(false);
    expect(
      isAnonymousPublicViewerEmail(`x-public-${UUID}@agent-native.local`),
    ).toBe(false);
    expect(
      isAnonymousPublicViewerEmail(`public-${UUID}@agent-native.localhost`),
    ).toBe(false);
    expect(
      isAnonymousPublicViewerEmail(`public-${UUID}@agent-native.local.evil`),
    ).toBe(false);
  });
});
