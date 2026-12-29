// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useStorePath } from "./store-site-flag";
import { TaskGet, FurtherReading, TaskHero, TaskStep } from "./task-guide";
import { pdfFormGuide } from "./task-pages";

const media = "/store-preview/guides/fill-out-a-pdf-form";

export default function FillPdfForm() {
  const storePath = useStorePath();
  return (
    <>
      <TaskHero app="pdfcraft" title={pdfFormGuide.title}>
        Fill in an interactive PDF in{" "}
        <a
          href={storePath("/apps/store/pdfcraft/")}
          target="_blank"
          rel="noopener noreferrer"
        >
          PdfCraft
        </a>
        , then check the saved copy in Preview on your Mac. Follow along with
        this{" "}
        <a href={media + "/Trail-Permit-Application-blank.pdf"} download>
          blank trail permit
        </a>
        .
      </TaskHero>
      <TaskStep
        width={1180}
        height={770}
        title="1. Open your form"
        src={media + "/guide07-step1-add-file"}
        caption="PdfCraft highlights the places you can type or check a box."
      >
        <p>
          In PdfCraft, click <strong>+ Open…</strong>, select your PDF and click{" "}
          <strong>Open</strong>.
        </p>
        <TaskGet app="pdfcraft" />
        <p>
          Look for highlighted fields. The practice permit has four text fields
          and three checkboxes. These steps need an interactive form.
        </p>
      </TaskStep>
      <TaskStep
        width={1180}
        height={770}
        title="2. Enter your answers"
        src={media + "/guide07-step2-fill-text"}
        caption="The permit asks for year, month and day, as in 2026-08-14."
      >
        <p>
          Click a highlighted field and enter your answer. Follow the format
          printed on your form. The sample permit asks for a name, trail, date
          (YYYY-MM-DD) and group size.
        </p>
      </TaskStep>
      <TaskStep
        width={1180}
        height={770}
        title="3. Check the boxes"
        src={media + "/guide07-step3-tick-checkboxes"}
        caption="All three trail rules are checked on the practice form."
      >
        <p>
          Click the square beside each statement that applies to you. Look for a
          check mark before moving on. If the square stays empty, zoom in and
          click inside it.
        </p>
      </TaskStep>
      <TaskStep
        width={1180}
        height={770}
        title="4. Save a copy"
        src={media + "/guide07-step4-save-as"}
        caption="Save the completed form separately."
      >
        <p>
          In PdfCraft, choose <strong>File → Save as…</strong>. Give the copy a
          different name, choose a folder and click <strong>Save</strong>. Keep
          the blank form for next time.
        </p>
      </TaskStep>
      <TaskStep
        height={770}
        title="5. Check the saved answers"
        src={media + "/guide07-step5-preview-verify"}
        caption="Check all four answers and three checkboxes in Preview."
      >
        <p>
          Open Preview on your Mac, press <kbd>Command+O</kbd> and select the
          saved copy. Click <strong>Open</strong>.
        </p>
        <p>
          Read each answer to the end and check the date and every tick mark. If
          anything is missing, return to PdfCraft and fix it before sending the
          form.
        </p>
      </TaskStep>
      <FurtherReading
        links={[
          ["Form support in PdfCraft", "/apps/reviews/pdfcraft/#forms"],
          ["Combine PDFs and reorder pages", "/apps/guides/combine-pdfs/"],
        ]}
      />
    </>
  );
}
