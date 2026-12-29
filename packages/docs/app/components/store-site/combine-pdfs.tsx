import { useStorePath } from "./store-site-flag";
import { TaskGet, TaskHero, TaskStep } from "./task-guide";
// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { pdfDeleteGuide } from "./task-pages";

const media = "/store-preview/guides/combine-pdfs";

export default function CombinePdfs() {
  const storePath = useStorePath();
  return (
    <>
      <TaskHero
        app="pdfcraft"
        title="How to combine PDFs and change the page order"
      >
        Combine PDFs and reorder pages in{" "}
        <a
          href={storePath("/apps/store/pdfcraft/")}
          target="_blank"
          rel="noopener noreferrer"
        >
          PdfCraft
        </a>{" "}
        <strong>without creating an account</strong>.
      </TaskHero>
      <TaskStep
        title="1. Combine the files"
        src={`${media}/pdf-combine`}
        poster={`${media}/pdf-combine-poster.png`}
        width={640}
        height={848}
        caption="A cover, a map and café tips become one walking guide."
      >
        <p>
          In PdfCraft, choose <strong>File → Combine files…</strong>
        </p>
        <TaskGet app="pdfcraft" />
        <ol className="list-decimal space-y-2 ps-6">
          <li>
            Click <strong>Add files…</strong>, select your PDFs and click{" "}
            <strong>Open</strong>.
          </li>
          <li>
            Drag the files into reading order. Check the list before you click{" "}
            <strong>Combine</strong>.
          </li>
          <li>
            Choose <strong>File → Save as…</strong> and give the combined PDF a
            new name.
          </li>
        </ol>
      </TaskStep>
      <TaskStep
        title="2. Move a page"
        src={`${media}/pdf-move-page`}
        caption="Green page 3 moves before blue page 2, then back."
      >
        <ol className="list-decimal space-y-2 ps-6">
          <li>
            Click <strong>Organize pages</strong> in the list on the left.
          </li>
          <li>
            Select only the page you want to move. Click any other selected page
            to clear it. Drag the page onto the left half of the page that
            should follow it. A blue line shows where it will land.
          </li>
          <li>
            If dragging selects several pages, select just the page you want to
            move. Right-click it and choose <strong>Cut</strong>. Right-click
            the page it should go after and choose <strong>Paste after</strong>.
            In this example, cut green page 3 and paste it after red page 1.
          </li>
          <li>
            Click <strong>Save pages</strong>, enter a new name and click{" "}
            <strong>Save</strong>.
          </li>
        </ol>
        <p>
          <strong>Reopen the new file before you send it.</strong> Check the
          first page, the last page and any page you moved.
        </p>
      </TaskStep>
      <TaskStep
        title="3. Put a two-sided scan in order"
        src={`${media}/pdfcraft-order-v2`}
        poster={`${media}/pdfcraft-order-v2-poster.jpg`}
        width={866}
        height={780}
        caption="Move 2 before 3, then 4 before 5."
      >
        <p>
          Your scanner may give you one PDF of fronts and one of backs. For a
          few sheets, you can drag the backs into place.
        </p>
        <p>
          <strong>Check the backs before you start.</strong> If the last sheet’s
          back comes first, work from the end of the list. In the example the
          fronts read 1, 3, 5 and the backs read 6, 4, 2. Leave 6 at the end.
        </p>
        <ol className="list-decimal space-y-2 ps-6">
          <li>
            Click <strong>Organize pages</strong>, then{" "}
            <strong>Open file</strong>, and choose the fronts.
          </li>
          <li>
            Click the round <strong>+</strong> after the last page and choose
            the backs.
          </li>
          <li>
            Drag each back onto the left half of the page that should follow it.
            For example, drop page 2 on page 3. The back of the last sheet
            belongs at the end.
          </li>
          <li>
            Choose <strong>Save pages</strong> or{" "}
            <strong>File → Save as…</strong>. Give the PDF a new name so you
            keep both original scans. Click <strong>Save</strong>, then reopen
            the copy and check that each front is followed by its own back.
          </li>
        </ol>
      </TaskStep>
      <section className="max-w-3xl space-y-5 py-8">
        <p>
          Need to remove an extra sheet? See how to{" "}
          <a href={storePath(pdfDeleteGuide.path)}>delete a page from a PDF</a>.
        </p>
        <p>
          <a href={storePath("/apps/reviews/pdfcraft/")}>
            Read our PdfCraft review
          </a>
        </p>
        <details className="space-y-3">
          <summary className="cursor-pointer text-[var(--b-text-primary)]">
            How we tested
          </summary>
          <p>
            On December 28, 2026, we combined three two-page PDFs on a Mac with
            PdfCraft 0.23.2, installed through Agent-Native 0.2.2470. We moved
            the sixth page to second place, saved and reopened the file.
          </p>
          <p>
            All six pages were there, in the new order. The first video uses a
            three-page walking guide, and the second shows how to move a page
            and put it back in a five-page document.
          </p>
          <p>
            We also put four scanned fronts and four reversed backs in order by
            hand. After three drags, we saved and reopened the file and found
            pages 1 to 8 in order.
          </p>
          <p>
            For the third video, we did the same with a six-page booklet in
            Agent-Native 0.2.2490. That took two drags.
          </p>
          <p>
            In a separate test with PdfCraft 0.23.2, we saved three pairs of
            fronts and backs twice, once with Save pages and once with Save as.
            Both files kept all six pages in order, with each front followed by
            its back.
          </p>
        </details>
      </section>
    </>
  );
}
