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
        A sequence diagram shows who sends each message and in what order. Start
        with a request and its reply, then show what happens when the request
        fails.
      </TaskHero>
      <TaskStep
        title="1. Draw the messages in order"
        src={media + "/step1-paste-base"}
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
          . Start a new diagram. In the <strong>Code</strong> pane, replace the
          sample text with your sequence or try this checkout.
        </p>
        <TaskGet app="mermaid" />
        <p>
          Declare the participants in the order you want them across the top.
          Read the four numbered arrows from top to bottom. Here solid arrows
          show requests and dashed arrows show replies.
        </p>
        <TaskCode name="sequence" />
      </TaskStep>
      <TaskStep
        title="2. Show an alternative outcome"
        src={media + "/step2-add-branch"}
        caption="The store sends a receipt only when the payment succeeds."
      >
        <p>
          Use <code>alt</code> for the first outcome and <code>else</code> for
          the other. In the example, replace the final two reply lines with the
          block below. You should see a frame around both outcomes. If the
          diagram stops rendering, check the closing <code>end</code>.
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
      <section className="grid gap-6 py-6 md:grid-cols-2">
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">Check the saved diagram</h2>
          <p>
            Open the saved SVG in your browser. If a label is cut off, enlarge
            the window or zoom out. Look for all three participants and both
            branches. Messages 3–4 show approval and 5–6 show a decline. Only
            one pair happens in a single checkout.
          </p>
          <p>
            Try changing “Submit order” to “Place order” in{" "}
            <a href={media + "/checkout-sequence.mmd"} download>
              the complete example
            </a>
            . Check that only the first message changes.
          </p>
        </div>
        <figure>
          <img
            loading="lazy"
            decoding="async"
            className="h-auto w-full"
            src={media + "/reopened.webp"}
            width={1456}
            height={1320}
            alt="The reopened checkout diagram with six arrows and the Approved and Declined branches."
          />
        </figure>
      </section>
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
