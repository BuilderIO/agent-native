import { useStorePath } from "./store-site-flag";
import { TaskGet, FurtherReading, TaskHero, TaskStep } from "./task-guide";
// i18n-raw-literal-disable-file: English editorial guides have no localized route.

const media = "/store-preview/guides/combine-pdfs";

export default function CombinePdfs() {
  const storePath = useStorePath();
  return (
    <>
      <TaskHero
        app="pdfcraft"
        title="How to combine PDFs and change the page order"
      >
        Combine PDFs and reorder pages on your computer without uploading your
        scans.{" "}
        <a
          href={storePath("/apps/store/pdfcraft/")}
          target="_blank"
          rel="noopener noreferrer"
        >
          PdfCraft
        </a>{" "}
        works without an account.
      </TaskHero>
      <TaskStep
        title="1. Combine the files"
        src={`${media}/combine-files`}
        width={640}
        height={400}
        caption="A cover, a map and café tips become one walking guide."
      >
        <TaskGet app="pdfcraft" />
        <p>
          In PdfCraft, choose <strong>File → Combine files…</strong>
        </p>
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
        src={`${media}/move-page`}
        width={640}
        height={400}
        caption="You can also drag a page. Here, green page 3 moves before blue page 2."
      >
        <ol className="list-decimal space-y-2 ps-6">
          <li>
            Click <strong>Organize pages</strong> in the list on the left.
          </li>
          <li>
            Select just the page you want to move. Right-click it and choose{" "}
            <strong>Cut</strong>. Right-click the page it should follow and
            choose <strong>Paste after</strong>. For example, to move page 3
            into second place, paste it after page 1.
          </li>
          <li>
            If you drag instead, check the page count. If it goes up, the drag
            made a copy. Click <strong>Undo</strong> and use Cut and Paste
            after.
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
        src={`${media}/order-scans`}
        width={1248}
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
            Check the page count after each drag. If it increases, click{" "}
            <strong>Undo</strong> and use Cut and Paste after instead.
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
        <details className="space-y-3">
          <summary className="cursor-pointer text-[var(--b-text-primary)]">
            How we tested
          </summary>
          <p>
            We combined three two-page PDFs in PdfCraft 0.23.2 on a Mac, moved
            page 6 to second place and reopened the file to check the order. For
            a two-sided scan, both Save pages and Save as kept all three pairs
            of fronts and backs in order.
          </p>
        </details>
      </section>
      <FurtherReading
        links={[
          [
            "Delete a page from a PDF",
            "/apps/guides/delete-a-page-from-a-pdf/",
          ],
          ["PdfCraft review", "/apps/reviews/pdfcraft/"],
        ]}
      />
    </>
  );
}
