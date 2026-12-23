import { beforeEach, describe, expect, it, vi } from "vitest";

const pdf = vi.hoisted(() => ({
  getText: vi.fn(),
  destroy: vi.fn(async () => undefined),
}));

vi.mock("pdf-parse", () => ({
  PDFParse: class {
    getText = pdf.getText;
    destroy = pdf.destroy;
  },
}));

import { extractUploadText } from "./uploads.js";

describe("extractUploadText for PDFs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("releases the parser after reading the text", async () => {
    pdf.getText.mockResolvedValue({ text: "Pricing page" });

    expect(await extractUploadText(".pdf", new Uint8Array())).toEqual({
      textContent: "Pricing page",
    });
    expect(pdf.destroy).toHaveBeenCalledOnce();
  });

  it("releases the parser when the PDF cannot be read", async () => {
    pdf.getText.mockRejectedValue(new Error("bad PDF"));

    expect(await extractUploadText(".pdf", new Uint8Array())).toEqual({
      textUnreadable: true,
    });
    expect(pdf.destroy).toHaveBeenCalledOnce();
  });
});
