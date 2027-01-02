import { SUPPORTED_LOCALES } from "@agent-native/core/localization/shared";
import { describe, expect, it } from "vitest";

import { signInCopyForDesignLink } from "./sign-in-copy";

describe("signInCopyForDesignLink", () => {
  it.each([
    "/design/x",
    "/design/x?a=1#n",
    "/present/x",
    "/visual-edit/x",
    "/share/x/y",
  ])("gives the design copy to a signed-out visitor on %s", (path) => {
    expect(signInCopyForDesignLink(path)?.["en-US"]).toEqual({
      title: "View this design",
      subtitle: "Sign in or create an account to continue.",
    });
  });

  it.each([
    "/",
    "/home",
    "/design",
    "/design/",
    "/visual-edit",
    "/templates?id=x",
    "/designs/x",
    "/design/x?intent=save",
  ])("gives no copy for %s", (path) => {
    expect(signInCopyForDesignLink(path)).toBeUndefined();
  });

  it("has a title and subtitle for every supported locale", () => {
    const copy = signInCopyForDesignLink("/design/x");

    for (const locale of SUPPORTED_LOCALES) {
      expect(copy?.[locale]?.title, `${locale} title`).toMatch(/\S/);
      expect(copy?.[locale]?.subtitle, `${locale} subtitle`).toMatch(/\S/);
    }
  });
});
