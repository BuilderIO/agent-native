import { describe, expect, it } from "vitest";

import {
  contentFormBlockRaw,
  readContentFormBlockData,
} from "./content-form-block";
import { contentFormLinkCanvas } from "./form-link-canvas";
import { formQuestionBlockRaw } from "./form-question-block";
import { docToNfm, nfmToDoc } from "./nfm";
import { parseRegistryBlockData } from "./nfm-registry";

const TOKEN = "7lOaJGZs4hsYDuOMNjAYfh97PhpROTntF1LCJBPgwY0";

describe("a form on a page", () => {
  it("stores only the form link's token and round-trips through the page body", async () => {
    const raw = contentFormBlockRaw("content-form-1", { link: TOKEN });
    expect(raw).toBe(`<ContentForm id="content-form-1" link="${TOKEN}" />`);
    await expect(parseRegistryBlockData(raw)).resolves.toMatchObject({
      type: "content-form",
      data: { link: TOKEN },
    });
    const saved = docToNfm(nfmToDoc(`Intro\n\n${raw}\n\nAfter`));
    expect(saved).toContain(raw);
    expect(docToNfm(nfmToDoc(saved))).toBe(saved);
  });

  it("reads the token out of a full form link an agent writes", async () => {
    await expect(
      parseRegistryBlockData(
        `<ContentForm id="content-form-2" link="https://content.example/form/${TOKEN}" />`,
      ),
    ).resolves.toMatchObject({ data: { link: TOKEN } });
  });

  it("holds no form for a link that isn't a form's", async () => {
    const parsed = await parseRegistryBlockData(
      '<ContentForm id="content-form-3" link="https://content.example/page/abc" />',
    );
    expect(readContentFormBlockData(parsed?.data)).toBeNull();
    expect(readContentFormBlockData({ link: TOKEN })).toEqual({ link: TOKEN });
  });

  it("is dropped from a form's page when the form's link shows it", async () => {
    const shown = await contentFormLinkCanvas(
      [
        "Welcome to the study.",
        contentFormBlockRaw("content-form-4", { link: TOKEN }),
        formQuestionBlockRaw("q-name", { propertyId: "name", required: true }),
      ].join("\n\n"),
      ["name"],
      "https://content.example",
    );
    expect(shown).toContain("Welcome to the study.");
    expect(shown).not.toContain("ContentForm");
    expect(shown).not.toContain(TOKEN);
  });
});
