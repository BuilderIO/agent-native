import { describe, expect, it } from "vitest";

import {
  NATIVE_AUTH_COPY,
  resolveNativeAuthCopy,
  signupDomainNotAllowedMessage,
} from "./auth-copy.js";

const LOCALES = Object.keys(NATIVE_AUTH_COPY) as Array<
  keyof typeof NATIVE_AUTH_COPY
>;

describe("signup domain refusal copy", () => {
  it("names the admitted domains instead of a generic failure", () => {
    expect(signupDomainNotAllowedMessage(["builder.io"])).toBe(
      "This workspace only admits @builder.io accounts. Sign in with one of those addresses.",
    );
  });

  it("lists every allowed domain", () => {
    expect(signupDomainNotAllowedMessage(["builder.io", "Builder.test"])).toBe(
      "This workspace only admits @builder.io, @builder.test accounts. Sign in with one of those addresses.",
    );
  });

  it("falls back rather than claiming an empty allow-list", () => {
    expect(signupDomainNotAllowedMessage([])).not.toMatch(/only admits/);
  });
});

describe("native auth copy", () => {
  it("joins the app terms to Builder's in English only", () => {
    expect(NATIVE_AUTH_COPY["en-US"].builderSignupCombinedPrefix).toBe(
      "and Builder.io’s",
    );
    const others = Object.entries(NATIVE_AUTH_COPY)
      .filter(([locale]) => locale !== "en-US")
      .map(([, copy]) => copy.builderSignupCombinedPrefix);
    expect(others.every((value) => value === undefined)).toBe(true);
  });

  it("keeps account creation discoverable from the entry subtitle", () => {
    expect(NATIVE_AUTH_COPY["en-US"].welcomeSubtitle).toBe(
      "Sign in or create your account",
    );
    expect(NATIVE_AUTH_COPY["en-US"].welcomeSubtitle).toMatch(
      /create your account/i,
    );
  });

  it("does not reintroduce the chooser phrasing on a view with no chooser", () => {
    expect(NATIVE_AUTH_COPY["en-US"].welcomeSubtitle).not.toBe(
      "Create an account or sign in",
    );
  });

  it.each(LOCALES)("defines entry copy for %s", (locale) => {
    const copy = NATIVE_AUTH_COPY[locale];
    expect(copy.welcomeTitle.trim()).not.toBe("");
    expect(copy.googleButton.trim()).not.toBe("");
    expect(copy.chatgptButton.trim()).not.toBe("");
    expect(copy.welcomeToApp).toContain("{appName}");
    expect(copy.welcomeSubtitle.trim()).not.toBe("");
    expect(copy.sendMagicLink.trim()).not.toBe("");
    expect(copy.signupVerifiedEmailRequired.trim()).not.toBe("");
    expect(copy.signupVerifiedEmailRequired).not.toBe(copy.signupInviteOnly);
    expect(copy.builderSignupDisclosure).toContain("Builder.io");
    expect(copy.sharedAccountHeadline).toContain("Agent-Native");
    expect(copy.emailLinkContinueTitle.trim()).not.toBe("");
    expect(copy.emailLinkContinueMessage.trim()).not.toBe("");
    expect(copy.emailLinkContinueAction.trim()).not.toBe("");
  });

  it("translates the verified email requirement for each non-English locale", () => {
    const translations = LOCALES.filter((locale) => locale !== "en-US").map(
      (locale) => NATIVE_AUTH_COPY[locale].signupVerifiedEmailRequired,
    );
    expect(translations).not.toContain(
      NATIVE_AUTH_COPY["en-US"].signupVerifiedEmailRequired,
    );
  });

  it("keeps Google sign-in timeout copy user-facing in every locale", () => {
    for (const locale of LOCALES) {
      expect(NATIVE_AUTH_COPY[locale].googleNeverFinished).not.toMatch(
        /redirect uri|server logs|agent-native/i,
      );
    }
    expect(NATIVE_AUTH_COPY["en-US"].googleNeverFinished).toBe(
      "Unable to sign in with Google right now. Please try again or use another sign-in method.",
    );
  });

  it("falls back to the default locale for an unknown request locale", () => {
    expect(resolveNativeAuthCopy("xx-XX").welcomeSubtitle).toBe(
      NATIVE_AUTH_COPY["en-US"].welcomeSubtitle,
    );
    expect(resolveNativeAuthCopy(undefined).welcomeSubtitle).toBe(
      NATIVE_AUTH_COPY["en-US"].welcomeSubtitle,
    );
  });
});
