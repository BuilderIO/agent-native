import { describe, expect, it } from "vitest";

import { contentFormFromPaste } from "./content-form-paste";

const TOKEN = "7lOaJGZs4hsYDuOMNjAYfh97PhpROTntF1LCJBPgwY0";
const APP = "https://content.example";

describe("contentFormFromPaste", () => {
  it("turns this app's form link into the form's token", () => {
    expect(contentFormFromPaste(` ${APP}/form/${TOKEN} `, APP)).toBe(TOKEN);
    expect(contentFormFromPaste(`${APP}/workspace/form/${TOKEN}`, APP)).toBe(
      TOKEN,
    );
  });

  it("keeps other links, other apps' form links and text as they are", () => {
    expect(
      contentFormFromPaste(`https://other.example/form/${TOKEN}`, APP),
    ).toBe(null);
    expect(contentFormFromPaste(`${APP}/page/abc123`, APP)).toBe(null);
    expect(contentFormFromPaste(`See ${APP}/form/${TOKEN}`, APP)).toBe(null);
    expect(contentFormFromPaste(TOKEN, APP)).toBe(null);
  });
});
