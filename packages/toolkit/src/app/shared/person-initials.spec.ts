import { describe, expect, it } from "vitest";

import { personInitials } from "./person-initials.js";

describe("personInitials", () => {
  it("takes one letter per word of a display name", () => {
    expect(personInitials("Dave Buster")).toBe("DB");
    expect(personInitials("  Ada  ")).toBe("A");
  });

  it("reads an email's local part without its +tag or domain", () => {
    expect(personInitials("bgirone+1220262@builder.io")).toBe("B");
    expect(personInitials("jane.doe@example.com")).toBe("JD");
  });

  it("falls back to a placeholder when nothing is left", () => {
    expect(personInitials("")).toBe("?");
    expect(personInitials("+tag@example.com")).toBe("?");
  });
});
