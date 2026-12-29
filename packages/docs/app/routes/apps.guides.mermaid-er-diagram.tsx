// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useLoaderData } from "react-router";

import {
  TaskGuide,
  TaskHero,
  TaskStep,
  TaskCode,
  TaskGet,
} from "../components/store-site/task-guide";
import {
  mermaidGuide,
  obsidianGuide,
  sqlGuide,
} from "../components/store-site/task-pages";
export { storePageLoader as loader } from "../components/store-site/store-site-flag";
export const meta = () => [
  { title: mermaidGuide.title + " | Agent-Native" },
  { name: "description", content: mermaidGuide.description },
];
const media = "/store-preview/guides/mermaid-er-diagram";
export default function Page() {
  if (!useLoaderData()) return <h1>404</h1>;
  return (
    <TaskGuide>
      <TaskHero title={mermaidGuide.title}>
        When your database changes, edit a few lines of Markdown instead of
        redrawing the diagram. In this example, you’ll add a table to track
        webhook retries.
      </TaskHero>
      <TaskStep
        title="1. Define the first two tables"
        src={media + "/step1"}
        caption="One workspace can register several webhook endpoints."
      >
        <p>
          Open{" "}
          <a
            href="/apps/store/mermaid/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Mermaid Live Editor
          </a>
          . In the <strong>Code</strong> pane on the left, select all the sample
          text and paste the code below.
        </p>
        <TaskGet app="mermaid" />
        <p>You’ll see two tables joined by a line labeled “registers”.</p>
        <p>
          The two bars mean exactly one. The circle and fork mean zero or more.
          Each endpoint belongs to one workspace, even if that workspace has no
          other endpoints.
        </p>
        <p>
          <code>PK</code> marks the primary key, <code>UK</code> a unique key
          and <code>FK</code> a foreign key.
        </p>
        <TaskCode name="base" />
      </TaskStep>
      <TaskStep
        title="2. Add delivery attempts"
        src={media + "/step2"}
        caption="The third table appears below the endpoint without moving any boxes by hand."
      >
        <p>
          Append the next block on a new line below the final closing brace in
          the same <strong>Code</strong> pane.
        </p>

        <p>
          Each retry gets a new <code>id</code> but keeps the same{" "}
          <code>endpoint_id</code>. Try adding <code>int retry_number</code>{" "}
          inside the last pair of braces. Look for the new row in the diagram.
        </p>
        <p>
          <a href={media + "/webhook-schema.mmd"} download>
            Download the complete Mermaid source
          </a>{" "}
          to compare with yours.
        </p>
        <TaskCode name="attempts" />
      </TaskStep>
      <TaskStep
        title="3. Preview the diagram in Markdown"
        src={media + "/step3"}
        caption="Obsidian renders the three tables in the note. The red box was added to the video."
      >
        <p>
          Save{" "}
          <a href={media + "/data-model.md"} download>
            data-model.md
          </a>{" "}
          inside an Obsidian vault. To use your own version, replace the example
          between the two lines of backticks. Keep the opening{" "}
          <code>{"```mermaid"}</code> and closing <code>{"```"}</code> on
          separate lines. These two lines tell Obsidian to render the text
          between them as a diagram.
        </p>
        <p>
          In Obsidian, press <strong>Command+O</strong> on Mac or{" "}
          <strong>Ctrl+O</strong> on Windows, type <strong>data-model</strong>{" "}
          and open the note. Switch to <strong>Reading view</strong>.
        </p>
        <p>
          If you see plain code, check the opening line for <code>mermaid</code>
          . If you see a syntax error, check that each table ends with a closing
          brace.
        </p>
        <p>
          New to Obsidian? Try the{" "}
          <a href={obsidianGuide.path}>sample vault in our daily notes guide</a>
          .
        </p>
      </TaskStep>
      <section className="grid items-start gap-6 border-t border-[var(--b-border-subtle)] py-8 md:grid-cols-2">
        <div className="grid gap-4">
          <h2 className="text-2xl font-semibold">Check both relationships</h2>
          <p>
            Start at the bottom. A delivery attempt’s <code>endpoint_id</code>{" "}
            points to <code>WEBHOOK_ENDPOINT.id</code>. Follow that endpoint’s{" "}
            <code>workspace_id</code> to <code>WORKSPACE.id</code>.
          </p>
          <p>
            Mermaid draws the lines you write. Marking a field <code>FK</code>{" "}
            alone won’t draw a line or enforce a constraint. Check each pair
            against the schema.
          </p>
          <p>
            Already have a SQL schema?{" "}
            <a href={sqlGuide.path}>Import it into drawDB</a> instead of writing
            the tables by hand.
          </p>
          <p>
            For other diagram types and export options, read our{" "}
            <a href="/apps/reviews/mermaid/">Mermaid Live Editor review</a>.
          </p>
        </div>
        <figure>
          <img
            loading="lazy"
            decoding="async"
            className="mx-auto w-full max-w-[360px]"
            width={480}
            height={664}
            src={media + "/relationships.webp"}
            alt="Workspace registers endpoints. Each endpoint logs zero or more delivery attempts."
          />
          <figcaption className="mt-2 text-sm">
            Each endpoint belongs to one workspace. Each delivery attempt
            belongs to one endpoint.
          </figcaption>
        </figure>
      </section>
    </TaskGuide>
  );
}
