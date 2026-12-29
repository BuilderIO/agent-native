// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { EditorLabel } from "./store-editor-label";
import { EvenIcon } from "./store-even-icon";
import { FileTable } from "./store-file-table";
import { useStorePath } from "./store-site-flag";
import {
  TaskStill,
  TaskClip,
  FurtherReading,
  TaskHero,
  TaskGet,
} from "./task-guide";

const media = "/store-preview/guides/visio/";
const pair = "grid items-center gap-5 md:grid-cols-2 md:gap-10 lg:gap-14";
const heading =
  "text-2xl font-semibold tracking-tight text-[var(--b-text-primary)] sm:text-3xl";
const link = "text-[var(--b-text-primary)] underline underline-offset-4";
const caption = "mt-3 text-sm leading-relaxed text-[var(--b-text-secondary)]";

export default function VisioGuide() {
  const path = useStorePath();
  return (
    <div className="grid min-w-0 grid-cols-1 gap-12 text-base leading-relaxed text-[var(--b-text-secondary)] sm:gap-16 [&_strong]:text-[var(--b-text-primary)]">
      <section className="max-w-3xl">
        <TaskHero app="drawio" title="How to open a Visio file without Visio">
          <p className="text-lg">
            <strong>
              Open a .vsdx or .vsd file for free in{" "}
              <a
                className={link}
                href={path("/apps/store/drawio/")}
                target="_blank"
                rel="noopener noreferrer"
              >
                draw.io
              </a>
              .
            </strong>{" "}
            Choose <strong>Open standard draw.io</strong> in the Get menu below
            to view it without installing anything. Check complex drawings
            against the original before editing. Some lines can disappear when
            you import the file.
          </p>
          <p>
            For older <strong>.vdx</strong> files, try{" "}
            <a
              className={link}
              target="_blank"
              rel="noopener noreferrer"
              href="https://www.libreoffice.org/discover/draw/"
            >
              LibreOffice Draw
            </a>
            . If someone needs a Visio file back, keep using Visio or choose a
            paid Lucidchart plan.
          </p>
        </TaskHero>
      </section>

      <section className={pair}>
        <div className="space-y-5">
          <h2 id="open-diagram" className={heading + " scroll-mt-28"}>
            How to open a Visio file in draw.io
          </h2>
          <TaskGet app="drawio" />
          <ol className="list-decimal space-y-4 ps-5 marker:font-semibold">
            <li>
              Start a blank diagram and drag your <strong>.vsdx</strong> or{" "}
              <strong>.vsd</strong> file onto the canvas.
            </li>
            <li>
              Compare the diagram with the original. If you don’t have Visio,
              ask for a PDF so you can spot missing lines or overlapping labels.
            </li>
            <li>
              Drag a box from just inside its edge. Check that its lines follow
              and nearby icons stay in place. Choose <strong>Undo</strong> to
              put the box back.
            </li>
            <li>
              Save a <strong>.drawio</strong> copy to keep editing, or export a
              PDF to share.
            </li>
          </ol>
        </div>
        <div className="grid gap-6">
          <TaskClip
            title="Open a Visio file in draw.io"
            src={media + "drawio-vsdx-drop"}
            caption="Drop the sample .vsdx onto a blank draw.io canvas. Six boxes and their connecting lines appear."
          />
          <TaskClip
            title="Move a connected box in draw.io"
            src={media + "visio-move-connected"}
            caption={
              <>
                In draw.io, moving Review request moves the three lines attached
                to it.{" "}
                <a
                  className={link}
                  href={media + "request-workflow.vsdx"}
                  download
                >
                  Download a sample .vsdx file
                </a>
                .
              </>
            }
          />
        </div>
      </section>

      <section className="space-y-5">
        <h2 className={heading}>Will your drawing look the same?</h2>
        <p className="max-w-3xl">
          Compare the red lines between the upper and lower rows of equipment.{" "}
          <strong>draw.io dropped many of the connections</strong> in this
          electrical drawing. LibreOffice Draw kept the lines, but they stayed
          behind when we moved a box.
        </p>
        <div className="grid gap-5 md:grid-cols-2 md:gap-10 lg:gap-14">
          {[
            {
              name: "draw.io",
              icon: "drawio.svg",
              file: "substation-drawio.webp",
              alt: "Several red connections are missing below the upper row of equipment.",
            },
            {
              name: "LibreOffice Draw",
              icon: "libreoffice.png",
              file: "substation-libreoffice.webp",
              alt: "Red lines run down to the lower equipment in the same area of the drawing.",
            },
          ].map(({ name, icon, file, alt }) => (
            <TaskStill
              key={file}
              width={1900}
              height={1190}
              src={media + file}
              alt={alt}
              caption={
                <span className="flex items-center gap-2">
                  <EvenIcon src={"/store-preview/icons/" + icon} size={20} />{" "}
                  {name}
                </span>
              }
            />
          ))}
        </div>
        <p className={caption}>
          Cropped exports of the same section of a{" "}
          <a
            className={link}
            target="_blank"
            rel="noopener noreferrer"
            href="https://zenodo.org/records/24343784"
          >
            drawing by Ramiro Augusto Costa
          </a>
          ,{" "}
          <a
            className={link}
            target="_blank"
            rel="noopener noreferrer"
            href="https://creativecommons.org/licenses/by/4.0/"
          >
            CC BY 4.0
          </a>
          .
        </p>
      </section>

      <section className="min-w-0 space-y-4">
        <h2 className={heading}>Which apps can edit your file?</h2>
        <FileTable
          columns={[
            ".vsdx",
            ".vsd",
            ".vdx",
            "Connectors stay attached",
            "Saves to Visio",
          ]}
          rows={[
            {
              app: "draw.io Desktop",
              cells: ["Yes", "Yes", "No", "Most in our .vsdx files", "No"],
            },
            {
              app: "LibreOffice Draw",
              cells: ["Yes", "Yes", "Yes", "No", "No"],
            },
            {
              app: "Lucidchart",
              cells: ["Yes*", "Yes*", "Yes*", "Not tested", "Paid plans"],
            },
            { app: "Excalidraw", cells: ["No", "No", "Not tested", "–", "No"] },
            { app: "Mermaid", cells: ["No", "No", "No", "–", "No"] },
          ]}
        />
        <p className={caption}>
          *{" "}
          <a
            className={link}
            target="_blank"
            rel="noopener noreferrer"
            href="https://help.lucid.co/hc/en-us/articles/21381214243604-Troubleshooting-Import-diagrams-into-Lucidchart"
          >
            Lucidchart lists these formats
          </a>{" "}
          and reserves editing imported files for{" "}
          <a
            className={link}
            target="_blank"
            rel="noopener noreferrer"
            href="https://help.lucid.co/hc/en-us/articles/360056903132-Lucid-Plans"
          >
            paid plans
          </a>
          . We tried the imports in draw.io, LibreOffice Draw and Excalidraw.
        </p>
      </section>

      <section className="space-y-6">
        <h2 className={heading}>Starting a new diagram instead?</h2>
        <div className="grid gap-5 md:grid-cols-2 md:gap-10 lg:gap-14">
          {[
            {
              name: "Excalidraw",
              id: "excalidraw",
              src: "/store-preview/apps/excalidraw.webp",
              alt: "A hand-drawn flow from sketch to prototype and shipping",
              note: "Sketch a flow with teammates on a shared canvas.",
            },
            {
              name: "Mermaid",
              id: "mermaid",
              src: "/store-preview/guides/mermaid-review/board-mermaid.webp",
              alt: "Text and the flowchart it generates in Mermaid Live Editor",
              note: "Write each step as text and let Mermaid lay out the diagram.",
            },
          ].map(({ name, id, src, alt, note }) => (
            <div className="space-y-3" key={id}>
              <TaskStill
                width={id === "mermaid" ? 2880 : 2040}
                height={id === "mermaid" ? 1800 : 1275}
                src={src}
                alt={alt}
              />
              <h3 className="text-xl font-semibold text-[var(--b-text-primary)]">
                <EditorLabel name={name} />
              </h3>
              <p>
                {note}{" "}
                <a className={link} href={path("/apps/reviews/" + id + "/")}>
                  Read our {name} review
                </a>
                .
              </p>
            </div>
          ))}
        </div>
      </section>

      <details className="max-w-3xl space-y-4">
        <summary className="cursor-pointer font-semibold text-[var(--b-text-primary)]">
          How we tested
        </summary>
        <p>
          On December 28, 2026, we dragged files made in Visio into draw.io
          33.0.9 and LibreOffice Draw 26.8.4 on Linux, and into draw.io in a
          browser. We didn’t test Windows or double-clicking a file.
        </p>
        <p>
          In three .vsdx files, draw.io kept 140 of 153, 21 of 21 and 32 of 32
          lines attached at both ends. None of the files we opened in
          LibreOffice Draw kept attached lines.
        </p>
        <p>
          In the fourth .vsdx file, the substation drawing, draw.io lost many
          straight lines. We saw this in an export from the Linux app and again
          after dropping the file into draw.io in a browser on a Mac. The two
          pictures are from the Linux exports.
        </p>
        <p>
          In a separate test, we used draw.io 32.8.8 installed through
          Agent-Native 0.2.2490 on a Mac.
        </p>
        <p>
          We moved a box with five lines in a .vsdx diagram, saved a .drawio
          copy and reopened it. All five lines were still attached at both ends,
          but the box had landed in the next lane and a small icon under it
          stayed behind.
        </p>
      </details>
      <FurtherReading
        links={[
          [
            "Import a diagram into draw.io",
            "https://www.drawio.com/doc/faq/import-diagram",
          ],
          [
            "Create a Mermaid sequence diagram",
            "/apps/guides/mermaid-sequence-diagram/",
          ],
        ]}
      />
    </div>
  );
}
