// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import {
  TaskGuide,
  TaskHero,
  TaskGet,
  TaskStep,
  TaskCode,
  FurtherReading,
} from "../components/store-site/task-guide";
import { excalidrawGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";

export const meta = () => [
  { title: excalidrawGuide.title + " | Agent-Native" },
  { name: "description", content: excalidrawGuide.description },
];

const media = "/store-preview/guides/mermaid-to-excalidraw";

export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero app="excalidraw" title={excalidrawGuide.title}>
        Want to move one box without rewriting your Mermaid flowchart? Convert
        it into Excalidraw shapes, then drag the box and watch its arrows
        follow.
      </TaskHero>
      <TaskStep
        title="1. Import your Mermaid flowchart"
        src={media + "/import"}
        caption="Insert the bug report flowchart from the Mermaid preview."
      >
        <p>
          Open{" "}
          <a
            href="https://excalidraw.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Excalidraw in your browser
          </a>
          . At the right end of the toolbar, choose{" "}
          <strong>More tools → Mermaid to Excalidraw</strong>.
        </p>
        <TaskGet app="excalidraw" />
        <p>
          Replace the example in <strong>Mermaid Syntax</strong> with your
          flowchart. Leave out the Markdown lines with three backticks. Check
          the preview and click <strong>Insert</strong>.
        </p>
        <p>
          Keep your original Mermaid text. Changes to the drawing won’t update
          it.
        </p>
        <p>
          Need an example? This flowchart sends a bug report down one of two
          paths. Braces create the decision diamond. The words between vertical
          bars label its arrows.
        </p>
        <TaskCode name="bugTriage" label="06.mmd" />
        <a href={media + "/06.mmd"} download className="underline">
          Download the Mermaid source
        </a>
      </TaskStep>
      <TaskStep
        title="2. Move a box"
        src={media + "/move"}
        caption="Both arrows follow “Assign to engineer” while the other boxes stay put."
      >
        <p>
          Click a blank spot to clear the selection. Drag the top edge of a box,
          away from the arrowhead. If the whole diagram moves, click outside it
          and try the edge again.
        </p>
        <p>
          In the example, move “Assign to engineer” to the left. The Yes arrow
          should still point to that box. The arrow below it should still lead
          to “Verify fix”.
        </p>
      </TaskStep>
      <TaskStep
        title="3. Save your drawing"
        src={media + "/reopen"}
        caption="The saved drawing reopens with “Assign to engineer” on the left."
      >
        <p>
          Open the top-left menu and choose <strong>Save to…</strong>. Give the
          drawing a new name and click <strong>Save to file</strong>. If asked,
          choose a folder and click <strong>Save</strong>.
        </p>
        <p>
          Save your current work before opening another file. Opening a drawing
          replaces the canvas. Choose <strong>Open</strong> from the same menu,
          select your <code>.excalidraw</code> file and click{" "}
          <strong>Open</strong>. Check that the box is where you left it.
        </p>
        <p>
          <a href={media + "/bug-triage.excalidraw"} download>
            Download the editable Excalidraw drawing
          </a>
        </p>
      </TaskStep>
      <FurtherReading
        links={[
          [
            "Mermaid flowchart shapes and arrows",
            "https://mermaid.js.org/syntax/flowchart.html",
          ],
          ["Excalidraw review", "/apps/reviews/excalidraw/"],
        ]}
      />
    </TaskGuide>
  );
}
