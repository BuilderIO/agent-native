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
import { rawGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: rawGuide.title + " | Agent-Native" },
  { name: "description", content: rawGuide.description },
];
const media = "/store-preview/guides/raw-to-jpeg";
export default function Page() {
  const storePath = useStorePath();
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="lightcraft" title={rawGuide.title}>
        Turn a batch of RAW photos into JPEGs without shrinking them. Check one
        export from each camera before sharing the set.
      </TaskHero>
      <TaskStep
        width={1024}
        height={754}
        title="1. Import the RAW files"
        src={media + "/import-grid"}
        caption="The three RAW files appear in All Photos."
      >
        <p>
          In{" "}
          <a
            href={storePath("/apps/store/lightcraft/")}
            target="_blank"
            rel="noopener noreferrer"
          >
            LightCraft
          </a>
          , choose <strong>File → Import Photos…</strong>.
        </p>
        <TaskGet app="lightcraft" />
        <p>
          Select the photos you want and click <strong>Open</strong>. Keep your
          RAW files so you can revisit exposure and white balance later.
        </p>
      </TaskStep>
      <TaskStep
        width={1024}
        height={754}
        title="2. Select the photos to export"
        src={media + "/select-grid"}
        caption="With three photos selected, the button says Export 3 Photos."
      >
        <p>
          In <strong>All Photos</strong>, click the first thumbnail. On a Mac,
          hold <kbd>Command</kbd> and click each additional photo. Click a
          selected photo again with <kbd>Command</kbd> held to leave it out.
        </p>
        <p>
          Click the <strong>Export</strong> arrow at the top right. Check the
          photo count in the dialog. If it’s wrong, cancel and adjust the
          selection before exporting.
        </p>
      </TaskStep>
      <TaskStep
        width={544}
        height={704}
        title="3. Keep the full dimensions"
        src={media + "/step3-export-fullsize"}
        caption="The export window shows three photos. Full size removes the 2048-pixel limit."
      >
        <p>
          Choose <strong>JPEG</strong> and tick <strong>Full size</strong>. The{" "}
          <strong>Long Edge</strong> and <strong>2048px</strong> controls
          disappear. Leaving that limit on would shrink a 6000-pixel photo to
          2048 pixels on its longest side.
        </p>
      </TaskStep>
      <TaskStep
        width={1236}
        title="4. Save the ZIP"
        src={media + "/step4-export-save"}
        caption="Save LightCraft Export.zip. Part of the export wait is cut."
      >
        <p>
          Click <strong>Export 3 Photos</strong> if you selected three. Save{" "}
          <strong>LightCraft Export.zip</strong> under an unused name.
          Double-click it in Finder and count the JPEGs.
        </p>
        <p>
          Select a JPEG in Finder. Choose <strong>File → Get Info</strong>,
          expand <strong>More Info</strong> and compare{" "}
          <strong>Dimensions</strong> with the original. For an uncropped photo
          the pixel dimensions should match.
        </p>
        <p>
          Our Canon EOS R6 file produced a 5472 × 3648 JPEG, the Fujifilm X-E2
          produced 4896 × 3264 and the Sony RX1 produced 6000 × 4000. If you see
          2048 on the long side, check Full size and export again.
        </p>
      </TaskStep>
      <p>
        We used LightCraft 0.23.0 on Mac and CC0 photos from{" "}
        <a
          href="https://raw.pixls.us/"
          target="_blank"
          rel="noopener noreferrer"
        >
          raw.pixls.us
        </a>
        .
      </p>
      <FurtherReading
        links={[
          ["Camera support in LightCraft", "/apps/reviews/lightcraft/"],
          ["Compare Lightroom alternatives", "/apps/alternatives/lightroom/"],
        ]}
      />
    </TaskGuide>
  );
}
