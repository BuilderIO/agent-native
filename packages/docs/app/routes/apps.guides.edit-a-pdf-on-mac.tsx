// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import { useStorePath } from "../components/store-site/store-site-flag";
import {
  FurtherReading,
  TaskCustomization,
  TaskGet,
  TaskGuide,
  TaskHero,
  TaskStep,
} from "../components/store-site/task-guide";
import { pdfEditGuide } from "../components/store-site/task-pages";

export { storePageLoader as loader } from "../components/store-site/store-site-flag";

export const meta = () => [
  { title: pdfEditGuide.title + " | Agent-Native" },
  { name: "description", content: pdfEditGuide.description },
];

const media = "/store-preview/guides/edit-a-pdf-on-mac";

export default function EditPdfOnMac() {
  const storePath = useStorePath();
  if (!useLoaderData()) return <h1>404</h1>;

  return (
    <TaskGuide>
      <TaskHero app="pdfcraft" title={pdfEditGuide.title}>
        <p>
          <strong>Start in Preview</strong> for highlights, notes, signatures,{" "}
          <a href={storePath("/apps/guides/fill-out-a-pdf-form/")}>
            filling out forms
          </a>
          ,{" "}
          <a href={storePath("/apps/guides/combine-pdfs/")}>combining files</a>{" "}
          or{" "}
          <a href={storePath("/apps/guides/delete-a-page-from-a-pdf/")}>
            deleting pages
          </a>
          . It is already on your Mac and needs no extra app.
        </p>
        <p>
          <strong>Need to change existing words?</strong> Preview only places a
          floating text box on top of the page. For a normal PDF, open it in{" "}
          <a
            href={storePath("/apps/store/pdfcraft/")}
            target="_blank"
            rel="noopener noreferrer"
          >
            PdfCraft
          </a>{" "}
          to rewrite words in place without paying for Acrobat, then save a
          separate copy and check it in Preview.
        </p>
      </TaskHero>

      <TaskStep
        title="1. Mark up, fill or rearrange pages in Preview"
        src={media + "/preview-annotation.webp"}
        width={1280}
        height={800}
        alt="Preview on macOS showing the Markup toolbar above a workshop brief with a red floating text box layered over existing text"
        caption="Preview adds a floating text annotation on top. The original words underneath stay unchanged."
      >
        <p>
          Double-click your PDF in Finder to open it in Preview, then choose{" "}
          <strong>File → Duplicate</strong> so your original stays safe. Press{" "}
          <kbd>Command+Shift+A</kbd> or choose{" "}
          <strong>View → Show Markup Toolbar</strong> to highlight text, add a
          signature, draw shapes or drop a text note over the page.
        </p>
        <p>
          For common page and form tasks, follow our step-by-step guides to{" "}
          <a href={storePath("/apps/guides/fill-out-a-pdf-form/")}>
            fill out a PDF form
          </a>
          ,{" "}
          <a href={storePath("/apps/guides/combine-pdfs/")}>
            combine PDFs and reorder pages
          </a>{" "}
          or{" "}
          <a href={storePath("/apps/guides/delete-a-page-from-a-pdf/")}>
            delete a page from a PDF
          </a>
          .
        </p>
        <p>
          <strong>Why Preview stops short:</strong> choosing{" "}
          <strong>Tools → Annotate → Text</strong> creates a separate overlay
          box. If you need to fix a typo or change a date inside an existing
          paragraph, move to step 2.
        </p>
      </TaskStep>

      <TaskStep
        title="2. Edit existing words in a normal PDF"
        src={media + "/edit-existing-text"}
        width={1280}
        height={800}
        caption="In PdfCraft, clicking Edit a PDF outlines editable text blocks so you can replace Friday with Thursday in place."
      >
        <p>
          PdfCraft is a free, open-source PDF editor that runs offline without
          an account. If you still have the original Word, Pages or Google Docs
          file, fix the text there and export a fresh PDF first.
        </p>
        <TaskGet app="pdfcraft" />
        <ol className="list-decimal space-y-2 ps-6">
          <li>
            In PdfCraft, click <strong>+ Open…</strong> and open your PDF (or{" "}
            <a
              className="underline"
              href={media + "/Harbor-Workshop-Brief.pdf"}
              download
            >
              download the practice brief
            </a>
            ).
          </li>
          <li>
            Click <strong>Edit a PDF</strong> in the left sidebar. Blue outlines
            appear around editable text blocks.
          </li>
          <li>
            Click a paragraph, double-click the word you want to change, type
            the replacement and click a blank spot on the page to apply it.
          </li>
        </ol>
        <p>
          <strong>Keep list edits on the same line.</strong> Same-line fixes in
          paragraphs and bullets kept outer bullets and sub-bullets aligned in
          PdfCraft, while wrapping a bullet onto an extra line shifted later
          lines away from their bullets. For wrapping list edits without the
          source file, free{" "}
          <a
            href="https://www.onlyoffice.com/desktop.aspx"
            target="_blank"
            rel="noopener noreferrer"
          >
            ONLYOFFICE Desktop Editors
          </a>{" "}
          puts each bullet in its own box so neighboring indents stay put.
        </p>
      </TaskStep>

      <TaskStep
        title="3. Save a separate copy and verify the text"
        src={media + "/verify-in-preview.webp"}
        width={1280}
        height={800}
        alt="The saved workshop brief reopened in macOS Preview with Command+F highlighting Thursday in the edited paragraph above intact bullets"
        caption="Check that the new word appears in the paragraph and the old word is gone, with nearby bullets and indents still aligned."
      >
        <p>
          In PdfCraft, choose <strong>File → Save as…</strong> and give the
          edited file a new name so the original remains untouched. The web
          edition installed by Get downloads a copy to your Downloads folder.
        </p>
        <p>
          Reopen the saved copy in Preview and read the edited line in context.
          Press <kbd>Command+F</kbd> to check that the new word appears in the
          paragraph and that the old word no longer shows up there, since a
          search hit alone can also match a floating annotation.
        </p>
        <p>
          Scan the lines below your edit before sharing. Check that line breaks,
          nearby bullets, indented sub-items and the font weight still match the
          rest of the page.
        </p>
      </TaskStep>

      <TaskStep
        title="4. Edit a scanned PDF after running OCR"
        src={media + "/scan-ocr-edit.webp"}
        width={1280}
        height={800}
        alt="A scanned workshop brief edited after OCR in PdfCraft and reopened in Preview, showing Thursday afternoon in a narrower Helvetica patch beside scanned text"
        caption="Editing a scan covers the original pixels with a flat patch and draws Helvetica on top, which looks narrower than the scanned text beside it."
      >
        <p>
          If you cannot highlight individual words in Preview, your PDF may be a
          scanned image with no text layer underneath. Neither Preview nor an
          editor can rewrite pixels directly as text.
        </p>
        <p>
          In PdfCraft, open <strong>Scan &amp; OCR</strong> and run{" "}
          <strong>Recognize text → In this file</strong> (the Mac app also runs
          OCR automatically when you click <strong>Edit a PDF</strong> on a
          scan). That adds a searchable text layer to clean English print,
          though bold headings and small symbols can still misread.
        </p>
        <p>
          Once text is recognized, editing a word covers the old pixels with a
          flat paper-colored patch and draws the replacement in Helvetica. That
          is useful for a quick fix on a form or receipt, but the mismatched
          font is noticeable on a polished document.
        </p>
      </TaskStep>

      <TaskCustomization
        title="5. Customize PdfCraft"
        src="/store-preview/mods/pdfcraft-compare-ocr"
        width={1280}
        height={800}
        caption="Compare scanned text checks a scan’s OCR layer against a fresh pass so you can apply only the fixes you choose."
        app="PdfCraft"
        id="pdfcraft"
        mods={["pdfcraft-compare-ocr", "pdfcraft-agent-mentions"]}
        prompt="Highlight any text box whose line count changes while I edit so I can catch shifted bullets before saving."
      />

      <section className="max-w-3xl space-y-5 border-t border-[var(--b-border-subtle)] py-8">
        <details className="space-y-3">
          <summary className="cursor-pointer font-medium text-[var(--b-text-primary)]">
            How we tested
          </summary>
          <p>
            On December 29, 2026 on macOS 26.6.2, we tested Preview 11.0,
            PdfCraft 0.23.2 for Mac and ONLYOFFICE Desktop Editors 10.0.0 on a
            one-page PDF containing headings, body text and a two-level bulleted
            list, plus a 250-DPI image-only scan of the same page. We reopened
            every saved copy in macOS Preview and inspected the PDF text and
            annotations with PDFKit.
          </p>
          <p>
            In Preview, adding a Text annotation stored a FreeText overlay and
            left the underlying text untouched. In PdfCraft, replacing a word in
            a paragraph and making a same-line edit inside a bullet both saved
            cleanly with bullets and indents intact; forcing a bullet to wrap
            onto a second line shifted every subsequent list line away from its
            bullet. In ONLYOFFICE, each bullet stayed in its own box, keeping
            neighboring bullets aligned even when one wrapped, though later
            boxes did not push down automatically. On the scanned PDF, PdfCraft
            recognized 141 words (misreading a bold title word and turning
            hollow bullets into lowercase “o”) and drew the edited word in a
            narrower Helvetica patch over the scan.
          </p>
        </details>
      </section>

      <FurtherReading
        links={[
          ["Combine PDFs and reorder pages", "/apps/guides/combine-pdfs/"],
          [
            "Fill out a PDF form and save your answers",
            "/apps/guides/fill-out-a-pdf-form/",
          ],
          ["PdfCraft review", "/apps/reviews/pdfcraft/"],
        ]}
      />
    </TaskGuide>
  );
}
