import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
const read = (...a) => execFileSync(a[0], a.slice(1), { encoding: "utf8" });
const xml = (f, k) => read("unzip", "-p", f, k);
export function verify(n, f) {
  if (n === 0) {
    const plain = (file) =>
      [
        ...xml(file, "word/document.xml").matchAll(
          /<w:t(?: [^>]*)?>(.*?)<\/w:t>/gs,
        ),
      ]
        .map((m) => m[1])
        .join("");
    assert.equal(plain(f), "Annual " + plain("fixtures/brief.docx"));
    return "All text matched";
  }
  if (n === 1) {
    const sheet = xml(f, "xl/worksheets/sheet1.xml");
    assert.match(sheet, /r="C6"[^>]*><v>158<\/v>/);
    const totals = [];
    for (let i = 2; i <= 9; i++) {
      let c = sheet.match(new RegExp('r="F' + i + '"[^>]*>(.*?)</c>'))?.[1];
      assert.ok(
        c?.includes(">SUM(B" + i + ":E" + i + ")</f>") ||
          (sheet.includes('<f t="shared" ref="F2:F9" si="0">SUM(B2:E2)</f>') &&
            c?.includes('<f t="shared" si="0"/>')),
      );
      totals.push(Number(c.match(/<v>(\d+)<\/v>/)?.[1]));
    }
    assert.deepEqual(totals, [363, 309, 243, 409, 488, 278, 207, 344]);
    return { C6: 158, totals };
  }
  const pages = (file) =>
    read("pdftotext", file, "-")
      .trim()
      .split("\f")
      .map((s) => s.replace(/\s+/g, " ").trim());
  assert.deepEqual(pages(f), pages("fixtures/coast.pdf"));
  assert.match(read("pdfinfo", f), /Pages:\s+3\b/);
  return "3 pages, all six lines matched in order";
}
