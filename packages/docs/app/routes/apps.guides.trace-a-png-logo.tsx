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
import { logoGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: logoGuide.title + " | Agent-Native" },
  { name: "description", content: logoGuide.description },
];
const media = "/store-preview/guides/trace-a-png-logo/";
export default function Page() {
  const storePath = useStorePath();
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="vectorcraft" title={logoGuide.title}>
        <p>
          Need to change one color in a logo but only have a PNG?{" "}
          <a
            href={storePath("/apps/store/vectorcraft/")}
            target="_blank"
            rel="noopener noreferrer"
          >
            VectorCraft
          </a>{" "}
          can trace a flat logo into shapes you can recolor separately. This
          works best with solid colors and sharp edges. Photos and soft shadows
          usually need more cleanup.
        </p>
      </TaskHero>
      <TaskStep
        title="1. Place the PNG on an artboard"
        src={media + "presets.webp"}
        alt="VectorCraft’s start screen with Social Square Post at the bottom right"
        width={480}
        height={330}
        caption="The 800 × 800 example fits inside Social Square Post with room on each side."
      >
        <TaskGet app="vectorcraft" />
        <p>
          On the start screen, look under{" "}
          <strong>Quickly start a new file</strong>. Pick a preset larger than
          the logo. For the example, choose <strong>Social Square Post</strong>{" "}
          (1080 × 1080). For a larger logo, choose <strong>File → New…</strong>{" "}
          and choose <strong>Pixels</strong> beside <strong>Width</strong>. Set
          both dimensions slightly larger than the PNG and click{" "}
          <strong>Create</strong>.
        </p>
        <p>
          Choose <strong>File → Place</strong>, select the PNG, click{" "}
          <strong>Open</strong>, then <strong>Place</strong>. Check that the
          whole logo sits inside the artboard. Anything outside it can get cut
          off.
        </p>
      </TaskStep>
      <TaskStep
        title="2. Trace the logo and turn it into paths"
        src={media + "trace"}
        caption="In the example, the sun changes color while the mountains stay green."
      >
        <p>
          Select the PNG. In <strong>Properties → Quick Actions</strong>, open
          the arrow beside <strong>Image Trace</strong> and choose{" "}
          <strong>Flat Logo</strong>. Clicking Image Trace itself gives you a
          black-and-white trace.
        </p>
        <p>
          Check the outlines before you commit. If colors have merged, open{" "}
          <strong>Preset</strong> under Image Trace in Properties and choose{" "}
          <strong>16 Colors</strong>. Once the shapes look right, click{" "}
          <strong>Expand</strong> under Image Trace in Properties. This turns
          the trace into editable paths.
        </p>
      </TaskStep>
      <TaskStep
        title="3. Replace a color"
        src={media + "recolor.webp"}
        alt="Recolor Artwork with red FF1D25 assigned to the orange swatch"
        width={408}
        height={528}
        caption="The new color for the sun is FF1D25. The mountains keep their original green."
      >
        <p>
          Keep the logo selected and choose{" "}
          <strong>Properties → Quick Actions → Recolor</strong>. In{" "}
          <strong>Recolor Artwork</strong>, find the color under{" "}
          <strong>Current Colors</strong>. Double-click its <strong>Hex</strong>{" "}
          value, type the replacement and click <strong>OK</strong>.
        </p>
        <p>
          Missing black or white? Uncheck <strong>Black</strong> or{" "}
          <strong>White</strong> beside <strong>Preserve</strong>. Check every
          area that used the old color.
        </p>
      </TaskStep>
      <TaskStep
        title="4. Export the SVG and check the edges"
        src={media + "result.webp"}
        width={924}
        height={786}
        alt="Reopened SVG showing the red sun, both mountain slopes and a white margin"
        caption="The white background is a separate shape in this SVG."
      >
        <p>
          Choose <strong>File → Export → Export As SVG…</strong>. Click{" "}
          <strong>OK</strong> in SVG Options and save under a new name. Open the
          file in a browser. If an edge is missing, fit the whole design inside
          the artboard and export again. Zoom in on straight edges. Tracing can
          leave small bumps, and the SVG keeps any empty space on the artboard.
        </p>
        <p>
          To check that you have editable shapes, open the SVG in a text editor.
          The{" "}
          <a download href={media + "pine-badge.svg"}>
            finished SVG
          </a>{" "}
          contains three paths and no embedded image. You can try the same edit
          on the{" "}
          <a download href={media + "pine-badge.png"}>
            original PNG
          </a>
          .
        </p>
      </TaskStep>
      <FurtherReading
        links={[
          [
            "How VectorCraft handles detailed images",
            "/apps/reviews/vectorcraft/#trace-a-photo",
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
