import { describe, expect, it } from "vitest";

import {
  googleSuiteGrants,
  googleSuiteScopes,
  isGoogleSuiteScopeSet,
  normalizeGoogleScope,
  parseGoogleSuiteProviderIds,
} from "./google-suite.js";

describe("parseGoogleSuiteProviderIds", () => {
  it("accepts a list of suite services and nothing else", () => {
    expect(parseGoogleSuiteProviderIds(undefined)).toBeUndefined();
    expect(parseGoogleSuiteProviderIds("gmail,google_calendar")).toEqual([
      "gmail",
      "google_calendar",
    ]);
    expect(parseGoogleSuiteProviderIds("gmail,slack")).toBeNull();
    expect(parseGoogleSuiteProviderIds("gmail,gmail")).toBeNull();
    expect(parseGoogleSuiteProviderIds("")).toBeNull();
  });
});

describe("googleSuiteScopes and isGoogleSuiteScopeSet", () => {
  it("never lets a request widen consent beyond the catalog's suite scopes", () => {
    const gmail = googleSuiteScopes(["gmail"]);

    expect(isGoogleSuiteScopeSet(gmail)).toBe(true);
    expect(
      isGoogleSuiteScopeSet([
        ...gmail,
        "https://www.googleapis.com/auth/cloud-platform",
      ]),
    ).toBe(false);
  });
});

describe("googleSuiteGrants", () => {
  it("marks a service connected only when every required scope is held", () => {
    const grants = googleSuiteGrants(googleSuiteScopes(["google_calendar"]));
    const byId = Object.fromEntries(grants.map((g) => [g.id, g]));

    expect(byId.google_calendar.missingScopes).toEqual([]);
    expect(byId.gmail.missingScopes.length).toBeGreaterThan(0);
    expect(byId.gmail.scopes).not.toContain(
      "https://www.googleapis.com/auth/gmail.modify",
    );
  });

  it("reads Google's long profile scope URLs as the catalog's short names", () => {
    expect(
      normalizeGoogleScope("https://www.googleapis.com/auth/userinfo.email"),
    ).toBe("email");
    expect(normalizeGoogleScope("openid")).toBe("openid");
  });
});
