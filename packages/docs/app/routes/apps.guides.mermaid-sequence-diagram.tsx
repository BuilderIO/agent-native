import { useLoaderData } from "react-router";

// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useStorePath } from "../components/store-site/store-site-flag";
import {
  TaskGuide,
  FurtherReading,
  TaskHero,
  TaskStep,
  TaskCode,
  TaskGet,
} from "../components/store-site/task-guide";
import { sequenceGuide } from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: sequenceGuide.title + " | Agent-Native" },
  { name: "description", content: sequenceGuide.description },
];
const media = "/store-preview/guides/mermaid-sequence-diagram";
export default function Page() {
  const storePath = useStorePath();
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero title={sequenceGuide.title} app="mermaid">
        Paste a <code>sequenceDiagram</code> into Mermaid Live Editor to see who
        sends each message and in what order. Edit the text to update the
        preview, then save it as an SVG.
      </TaskHero>
      <TaskStep
        title="1. Preview your Mermaid code"
        src={media + "/base.webp"}
        width={1356}
        height={766}
        alt="Customer submits the order, Store charges the card, Payment approves it and Store sends a receipt."
        caption="Customer, Store and Payment each get a vertical line."
      >
        <p>
          Open{" "}
          <a
            href={storePath("/apps/store/mermaid/")}
            target="_blank"
            rel="noopener noreferrer"
          >
            Mermaid Live Editor
          </a>
          . In the <strong>Code</strong> pane on the left, replace the sample
          with your own source or try the checkout below. Leave out Markdown
          backticks. The preview appears on the right.
        </p>
        <TaskGet app="mermaid" />
        <p>
          In <code>Customer-&gt;&gt;Store: Submit order</code>, Customer sends
          the message, Store receives it and the words after the colon label the
          arrow. Read the four arrows from top to bottom. Dashed arrows show the
          replies here.
        </p>
        <TaskCode name="sequence" />
      </TaskStep>
      <TaskStep
        title="2. Edit the diagram and watch the preview"
        src={media + "/branch.webp"}
        width={1360}
        height={1150}
        alt="Approved and Declined branches send a receipt or ask for another card."
        caption="The store sends a receipt only when the payment succeeds."
      >
        <p>
          Edit a message in your diagram and watch the preview change. If you’re
          using the example, try changing “Submit order” to “Place order”. If
          you’re done, skip to step 3.
        </p>
        <p>
          To show two possible outcomes, use <code>alt</code> for the first
          outcome and <code>else</code> for the other. In the example, replace
          the final two reply lines with the block below. You should see a frame
          around both outcomes. If the diagram stops rendering, check the
          closing <code>end</code>.
        </p>
        <TaskCode name="branch" />
      </TaskStep>
      <TaskStep
        title="3. Save the diagram as an SVG"
        src={media + "/step3-export"}
        caption="Choose SVG in Actions and save the diagram."
      >
        <p>
          Open <strong>Actions</strong> at the bottom left, click{" "}
          <strong>SVG</strong>, choose a folder and click <strong>Save</strong>.
          Keep the diagram text separately so you can change it later.
        </p>
      </TaskStep>
      <TaskStep
        title="Check the saved diagram"
        src={media + "/reopened.webp"}
        width={1456}
        height={1320}
        alt="The reopened checkout diagram with six arrows and the Approved and Declined branches."
        caption="The saved diagram shows both possible payment outcomes."
      >
        <p>
          Open the saved SVG in your browser. If a label is cut off, enlarge the
          window or zoom out. In the example with both branches, look for all
          three participants. Messages 3–4 show approval and 5–6 show a decline.
          Only one pair happens in a single checkout.
        </p>
        <p>
          Download{" "}
          <a href={media + "/checkout-sequence.mmd"} download>
            the complete example
          </a>{" "}
          to compare the branch syntax.
        </p>
      </TaskStep>
      <FurtherReading
        links={[
          [
            "Mermaid sequence diagram syntax",
            "https://mermaid.js.org/syntax/sequenceDiagram.html",
          ],
          [
            "Write an ER diagram in Markdown",
            "/apps/guides/mermaid-er-diagram/",
          ],
          ["Mermaid Live Editor review", "/apps/reviews/mermaid/"],
        ]}
      />
    </TaskGuide>
  );
}
