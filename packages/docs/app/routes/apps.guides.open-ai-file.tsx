import { useLoaderData } from "react-router";

// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useStorePath } from "../components/store-site/store-site-flag";
import {
  TaskGuide,
  FurtherReading,
  TaskHero,
  TaskStep,
  TaskGet,
} from "../components/store-site/task-guide";
import { aiGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: aiGuide.title + " | Agent-Native" },
  { name: "description", content: aiGuide.description },
];
const media = "/store-preview/guides/open-ai-file/";
export default function OpenAiFile() {
  const storePath = useStorePath();
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="vectorcraft" title={aiGuide.title}>
        <p>
          Select the .ai file in Finder and press <strong>Space</strong>. If you
          see the artwork, you can view it without installing anything.
        </p>
        <p>
          <strong>Seeing “saved without PDF Content” instead?</strong> Your Mac
          is looking for a PDF preview. The Illustrator artwork can still be
          inside.{" "}
          <a
            target="_blank"
            rel="noopener noreferrer"
            href={storePath("/apps/store/vectorcraft/")}
          >
            VectorCraft
          </a>{" "}
          opened the poster below even when Quick Look and Preview showed only
          the warning.
        </p>
      </TaskHero>
      <section className="grid gap-5 border-t border-[var(--b-border-subtle)] py-7 md:grid-cols-2 md:gap-10">
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-tight">
            1. Check what your Mac can display
          </h2>
          <p>
            To zoom in, right-click the file in Finder and choose{" "}
            <strong>Open With → Preview</strong>. If you see the same notice,
            changing the file extension won’t help. For a quick proof, ask the
            designer for a PDF. To open the original yourself, try the editor
            below.
          </p>
          <p>
            These two files contain the same design. We saved one with PDF
            compatibility turned on and the other with it turned off.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              ["on", "With PDF preview", "Harbor Light coffee poster"],
              [
                "off",
                "Without PDF preview",
                "Adobe’s repeated notice about missing PDF content",
              ],
            ] as const
          ).map(([key, label, alt]) => (
            <figure key={key}>
              <img
                loading="lazy"
                decoding="async"
                className="w-full rounded-lg border border-[var(--b-border-subtle)]"
                width={key === "on" ? 688 : 693}
                height={key === "on" ? 830 : 855}
                src={media + "step1-ql-" + key + ".webp"}
                alt={alt}
              />
              <figcaption className="mt-2 text-sm">
                {label}
                <br />
                <a
                  className="underline"
                  download
                  href={media + "harbor-pdf-" + key + ".ai"}
                  aria-label={"Download the poster " + label.toLowerCase()}
                >
                  Download .ai
                </a>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
      <TaskStep
        title="2. Open the Illustrator artwork"
        src={media + "step2-open-off-in-vc"}
        caption="The poster that showed only a warning in Preview opens in VectorCraft."
      >
        <TaskGet app="vectorcraft" />
        <p>
          In VectorCraft, choose <strong>File → Open…</strong>, select the .ai
          file and click <strong>Open</strong>. If you just need to check the
          wording, you can stop here.
        </p>
        <p>
          <strong>Pink behind the text?</strong> A substitute font can change
          the spacing. Compare small labels and the edges of the artwork with a
          reference before you rely on the layout.
        </p>
        <p>
          We also opened the National Park Service’s{" "}
          <a
            target="_blank"
            rel="noopener noreferrer"
            href="https://www.nps.gov/npgallery/AssetDetail/c51f64fd-51dc-400e-b562-d02789c95933"
          >
            Yosemite park map
          </a>
          , saved without PDF content. Roads, trails and rivers appeared, but
          nearly all the labels used a substitute font. To try it, download the
          compressed ZIP. The other download is a PDF.
        </p>
      </TaskStep>
      <TaskStep
        title="3. Edit a shape or change the wording"
        src={media + "step3-edit-seven-to-six"}
        caption="The sun moves behind the peak and the opening time changes from seven to six."
      >
        <p>
          Use the <strong>Selection</strong> tool to drag a shape. To change the
          wording, choose the <strong>Area Type</strong> tool (the boxed T) and
          click the text. If you see a missing-font warning, click{" "}
          <strong>OK</strong> only if a substitution is acceptable.
        </p>
        <p>
          If the type must match, keep the original and ask the designer for the
          edit. The version we tried in Agent-Native couldn’t use Georgia even
          though it was installed on the Mac.
        </p>
      </TaskStep>
      <TaskStep
        title="4. Save a separate copy"
        src={media + "step4-save-ai"}
        caption="PDF-compatible .ai adds a preview that a Mac can display."
      >
        <p>
          Choose <strong>File → Save As…</strong>. Set <strong>Format</strong>{" "}
          to <strong>PDF-compatible .ai</strong>, enter a new filename and click{" "}
          <strong>OK</strong>. Choose a folder and click <strong>Save</strong>.
        </p>
        <p>
          Keep the original. VectorCraft leaves some graphic styles out of the
          editing data for other apps, so don’t replace the designer’s file with
          this copy.
        </p>
      </TaskStep>
      <TaskStep
        title="5. Check the saved file"
        src={media + "step5-reopen-ai"}
        caption="Reopening the copy in VectorCraft confirms the new opening time and sun position."
      >
        <p>
          Close the tab and use <strong>File → Open…</strong> to reopen the
          copy. Open it in Preview too, especially if the recipient will use it
          to check the design.
        </p>
        <p>
          <strong>Check even the text you didn’t edit.</strong> Preview showed
          the poster with all three lines in Source Sans 3 instead of Georgia.
          The pink highlighting was gone.
        </p>
        <p>
          In Illustrator 31.0.1, the same copy still used Georgia and all three
          lines were editable. The poster still said “six” and the sun was lower
          and farther right. Before printing, ask the recipient to check the
          fonts in the app they’ll use.
        </p>
      </TaskStep>
      <figure className="mx-auto max-w-sm pb-8">
        <img
          loading="lazy"
          decoding="async"
          className="w-full rounded-lg"
          src={media + "saved-preview.png"}
          width={760}
          height={880}
          alt="The poster’s title and subtitle in Preview after saving"
        />
        <figcaption className="mt-2 text-sm">
          Preview shows the substitute font without the pink highlighting.
        </figcaption>
      </figure>
      <FurtherReading
        links={[
          [
            "What survives an Illustrator import in VectorCraft",
            "/apps/reviews/vectorcraft/",
          ],
          [
            "Compare Illustrator alternatives",
            "/apps/alternatives/illustrator/",
          ],
        ]}
      />
    </TaskGuide>
  );
}
