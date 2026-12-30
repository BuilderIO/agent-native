import { describe, expect, it } from "vitest";

import { referencesSavedKeys } from "./key-reference.js";

describe("referencesSavedKeys", () => {
  it("finds a reference in strings and in serialized objects", () => {
    expect(referencesSavedKeys("https://${keys.WEBHOOK}")).toBe(true);
    expect(
      referencesSavedKeys(undefined, { Authorization: "Bearer ${keys.TOKEN}" }),
    ).toBe(true);
    expect(referencesSavedKeys(null, { nested: ["${keys.TOKEN}"] })).toBe(true);
  });

  it("ignores text that would not resolve a saved key", () => {
    expect(referencesSavedKeys("https://example.com", { a: "b" })).toBe(false);
    expect(referencesSavedKeys("${keys.}", "${env.TOKEN}", undefined)).toBe(
      false,
    );
  });
});
