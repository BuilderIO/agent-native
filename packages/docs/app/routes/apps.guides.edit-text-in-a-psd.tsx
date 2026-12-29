// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import {
  TaskGuide,
  FurtherReading,
  TaskHero,
  TaskStep,
  TaskGet,
} from "../components/store-site/task-guide";
import { psdGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: psdGuide.title + " | Agent-Native" },
  { name: "description", content: psdGuide.description },
];
const folder = "/store-preview/guides/edit-text-in-a-psd/";
export default function EditText() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero title={psdGuide.title} app="photocraft">
        <p>
          <strong>Just need to see the design?</strong> On a Mac, right-click
          the PSD in Finder and choose <strong>Open With → Preview</strong>. In
          a browser, open{" "}
          <a
            href="https://www.photopea.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Photopea
          </a>{" "}
          and choose <strong>File → Open</strong>.
        </p>
        <p>
          <strong>Need to change a name or date?</strong> Open a copy in{" "}
          <a
            href="/apps/store/photocraft/"
            target="_blank"
            rel="noopener noreferrer"
          >
            PhotoCraft
          </a>
          . Look for a <strong>T</strong> next to the layer name to find
          editable text.
        </p>
      </TaskHero>
      <TaskStep
        title="1. Open the PSD and find the text layer"
        src={folder + "psd-layer-eye"}
        caption={
          <>
            <a download href={folder + "riviera-inter-practice.psd"}>
              Download the practice PSD
            </a>{" "}
            and toggle the eye next to NICE.
          </>
        }
      >
        <p>
          In PhotoCraft, choose <strong>File → Open</strong> and select a copy
          of your PSD.
        </p>
        <TaskGet app="photocraft" />
        <p>
          In <strong>Layers</strong>, click the eye next to the text layer. If
          the words disappear, you’ve found the right layer. Click again to show
          it.
        </p>
        <p>
          <strong>No T?</strong> The words may be part of the picture. Ask the
          designer for a copy with editable text.
        </p>
      </TaskStep>
      <TaskStep
        title="2. Replace the words"
        src={folder + "psd-edit-text"}
        caption="Replace NICE with CANNES on the poster."
      >
        <p>
          <strong>See a warning triangle?</strong> PhotoCraft may substitute a
          font. If the text needs to match exactly, ask the designer for the
          font name, install the matching font and reopen your copy.
        </p>
        <p>
          Double-click the <strong>T</strong>, select the text and type the new
          words. Check the spacing, then click the check mark.
        </p>
      </TaskStep>
      <TaskStep
        title="3. Save an editable copy"
        src={folder + "psd-save-reopen"}
        caption="Reopen the saved PSD to check the text layer."
      >
        <p>
          Choose <strong>File → Save As</strong>, give the copy a new name
          ending in <strong>.psd</strong> and click <strong>Save</strong>.
          Reopen it and double-click the <strong>T</strong> to check that you
          can still edit the text. Check the last word on each line against the
          original layout. A replacement font can push a word onto a new line or
          past the edge of the text box.
        </p>
      </TaskStep>
      <TaskStep
        title="4. Share a PNG"
        src={folder + "psd-quick-export"}
        caption="Export the finished poster as a PNG."
      >
        <p>
          Choose <strong>File → Export → Quick Export as PNG</strong>. The PNG
          flattens the layers. Keep the PSD for future edits.
        </p>
      </TaskStep>
      <section className="grid gap-4 border-t border-[var(--b-border-subtle)] pt-8">
        <h2 className="text-2xl font-semibold">
          What if I don’t want to install an app?
        </h2>
        <p className="max-w-[75ch]">
          Open your PSD in{" "}
          <a
            href="https://www.photopea.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Photopea
          </a>{" "}
          in your browser. Double-click the <strong>T</strong> in Layers,
          replace the text and confirm with the check mark. Choose{" "}
          <strong>File → Save as PSD</strong> to download the edited copy. The
          city on the original Arial version of the poster stayed editable when
          we reopened it in Photopea.
        </p>
        <details className="max-w-[75ch]">
          <summary className="cursor-pointer font-medium">
            What we checked in PhotoCraft
          </summary>
          <p className="mt-3">
            On a Mac, we installed PhotoCraft 0.24.6 through Agent-Native,
            edited the city, saved a PSD, reopened it and exported a PNG. The
            other five layers stayed unchanged. The practice poster uses Inter
            SemiBold. In the original poster, PhotoCraft substituted Inter
            SemiBold for Arial Bold when we opened the text layer.
          </p>
        </details>
      </section>
      <FurtherReading
        links={[
          [
            "Which layers stay editable in PhotoCraft?",
            "/apps/reviews/photocraft/#template-test",
          ],
          ["Compare Photoshop alternatives", "/apps/alternatives/photoshop/"],
        ]}
      />
    </TaskGuide>
  );
}
