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
        Edit the layout, wording and colors of your Mermaid flowchart directly
        on the Excalidraw canvas. Keep the original Mermaid text because edits
        in Excalidraw won’t update it.
      </TaskHero>
      <TaskStep
        title="1. Import your Mermaid flowchart"
        width={1280}
        height={754}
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
        <p>
          Replace the example in <strong>Mermaid Syntax</strong> with your
          flowchart. Leave out the Markdown lines with three backticks. Check
          the preview and click <strong>Insert</strong>.
        </p>
        <p>No diagram handy? Try this bug report flowchart.</p>
        <TaskCode name="bugTriage" label="bug-triage.mmd" />
        <p>
          Braces create the decision diamond. The words between vertical bars
          label its arrows.
        </p>
        <a
          href={media + "/06.mmd"}
          download="bug-triage.mmd"
          className="underline"
        >
          Download the Mermaid source
        </a>
      </TaskStep>
      <TaskStep
        title="2. Edit your flowchart visually"
        width={756}
        height={590}
        src={media + "/move"}
        caption="Both arrows follow “Assign to engineer” while the other boxes stay put."
      >
        <p>
          Click a blank spot to deselect the whole diagram. Double-click a label
          to rewrite it, or select a shape and choose a new stroke or background
          color.
        </p>
        <p>
          To change the layout, drag a shape by its label or border. Attached
          arrows follow as you move it.
        </p>
      </TaskStep>
      <TaskStep
        title="3. Save your drawing"
        width={1280}
        height={754}
        src={media + "/reopen"}
        caption="The saved drawing reopens with “Assign to engineer” on the left."
      >
        <p>
          Open the top-left menu and choose <strong>Save to…</strong>. Give the
          drawing a new name and click <strong>Save to file</strong>. If asked,
          choose a folder and click <strong>Save</strong>.
        </p>
        <p>
          Opening a drawing replaces the canvas, so save your work first. Choose{" "}
          <strong>Open</strong> from the same menu. If the canvas already has
          content, click <strong>Load from file</strong> when prompted. Select
          your <code>.excalidraw</code> file and click <strong>Open</strong>.
        </p>
        <p>
          <a href={media + "/bug-triage.excalidraw"} download>
            Download the editable Excalidraw drawing
          </a>
        </p>
      </TaskStep>
      <TaskStep
        title="4. Customize Excalidraw (optional)"
        src="/store-preview/mods/excalidraw-tidy-diagram-coast"
        poster="/store-preview/mods/excalidraw-tidy-diagram-coast-result.webp"
        caption="Tidy diagram arranges a trip plan into rows, with each stop above its activities."
      >
        <p>
          Arrows crossing after a few edits? Open your saved{" "}
          <code>.excalidraw</code> file in the Agent-Native edition of
          Excalidraw. You can add either of these mods to it.
        </p>
        <p>
          <a href="/apps/mods/excalidraw-tidy-diagram/">Tidy diagram</a>{" "}
          straightens out a flowchart in one pass. Select the connected shapes,
          right-click and choose <strong>Tidy diagram</strong>. The arrows tell
          it which boxes go first.
        </p>
        <p>
          <a href="/apps/mods/excalidraw-code-window/">Code window</a> puts a
          syntax-highlighted snippet beside a step. For a bug report, paste the
          failing request next to the decision it triggers.
        </p>
        <TaskGet app="excalidraw" />
      </TaskStep>
      <FurtherReading
        links={[
          [
            "Mermaid flowchart shapes and arrows",
            "https://mermaid.js.org/syntax/flowchart.html",
          ],
          [
            "How to make a Mermaid sequence diagram",
            "/apps/guides/mermaid-sequence-diagram/",
          ],
          ["Excalidraw review", "/apps/reviews/excalidraw/"],
        ]}
      />
    </TaskGuide>
  );
}
