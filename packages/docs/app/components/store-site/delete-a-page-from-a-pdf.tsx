// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useStorePath } from "./store-site-flag";
import { TaskGet, TaskHero, TaskStep } from "./task-guide";
import { pdfDeleteGuide, pdfGuide } from "./task-pages";

const media = "/store-preview/guides/delete-a-page-from-a-pdf";

export default function DeletePdfPage() {
  const storePath = useStorePath();
  return (
    <>
      <TaskHero app="pdfcraft" title={pdfDeleteGuide.title}>
        Remove a page in{" "}
        <a
          href={storePath("/apps/store/pdfcraft/")}
          target="_blank"
          rel="noopener noreferrer"
        >
          PdfCraft
        </a>{" "}
        and save a shorter copy. Try removing Budget from this{" "}
        <a href={media + "/sample5-original.pdf"} download>
          five-page practice PDF
        </a>
        .
      </TaskHero>
      <TaskStep
        width={1056}
        height={660}
        title="1. Select just the page you want to remove"
        src={media + "/step1-select-page"}
        caption="Budget is page 4. It should be the only highlighted thumbnail."
      >
        <p>
          In PdfCraft, click <strong>+ Open…</strong> and choose your PDF.
        </p>
        <TaskGet app="pdfcraft" />
        <p>
          Click <strong>Organize pages</strong> on the left. Select the page you
          want to remove. Click any other highlighted thumbnail to deselect it.
        </p>
        <p>
          In the practice file, check that only <strong>Budget</strong> has a
          tick and a blue outline. <strong>Pages selected</strong> should show{" "}
          <strong>4</strong>.
        </p>
      </TaskStep>
      <TaskStep
        width={1056}
        height={660}
        title="2. Delete the selected page"
        src={media + "/step2-delete-page"}
        caption="Notes now follows Route Map."
      >
        <p>
          Choose <strong>Edit → Delete</strong>. When PdfCraft asks{" "}
          <strong>Delete page?</strong>, click <strong>Delete</strong>.
        </p>
        <p>
          If pressing the Delete key did nothing, use the Edit menu. Check that
          four pages remain before saving.
        </p>
      </TaskStep>
      <TaskStep
        title="3. Save a separate copy"
        src={media + "/step3-save-copy"}
        caption="The shorter copy has a new name, sample5-no-budget.pdf."
      >
        <p>
          Choose <strong>File → Save as…</strong>. Enter a new name, such as{" "}
          <strong>sample5-no-budget.pdf</strong>, and click{" "}
          <strong>Save</strong>.
        </p>
        <p>
          If you’re asked to replace a file, click <strong>Cancel</strong> and
          choose a different name.
        </p>
      </TaskStep>
      <TaskStep
        width={1266}
        height={756}
        title="4. Reopen both files"
        src={media + "/step4-reopen-both"}
        caption="The copy has four pages. The original still has all five."
      >
        <p>
          Close the document. Click <strong>+ Open…</strong> and open the new
          copy. In <strong>Organize pages</strong>, check for Cover, Agenda,
          Route Map and Notes, in that order.
        </p>
        <p>
          Open the original and check that Budget is still between Route Map and
          Notes.
        </p>
      </TaskStep>
      <section className="max-w-3xl space-y-5 py-8">
        <p>
          Need to move a page instead? See how to{" "}
          <a href={storePath(pdfGuide.path)}>
            combine PDFs and change the page order
          </a>
          .
        </p>
        <p>
          <a href={storePath("/apps/reviews/pdfcraft/")}>
            Read our PdfCraft review
          </a>
        </p>
      </section>
    </>
  );
}
